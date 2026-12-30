/**
 * Usuarios de la edición PWA: administración y docentes de un mismo
 * dispositivo compartido. Cada persona entra con su tarjeta QR o con usuario
 * y contraseña, y su perfil decide qué menú ve.
 *
 * Importante: los resúmenes criptográficos se calculan SIEMPRE antes de abrir
 * la transacción. IndexedDB cierra la transacción si se espera a otra cosa.
 */
import { now, transaction, wait } from './db';
import { hashPassword, randomToken, sha256 } from './crypto';
import { restoreBackup, type Backup } from './store';

export type LocalRole = 'admin' | 'usuario';
export const ROLE_NAME: Record<LocalRole, string> = { admin: 'Administración', usuario: 'Docente' };

/** Fila tal como se guarda. Los campos de clave nunca salen de este módulo. */
type UserRow = {
	id: number;
	name: string;
	username: string;
	role: LocalRole;
	active: boolean;
	password_hash: string | null;
	password_salt: string | null;
	card_hash: string | null;
	created_at: string;
};

export type LocalUser = {
	id: number;
	name: string;
	username: string;
	role: LocalRole;
	active: boolean;
	has_password: boolean;
	has_card: boolean;
	created_at: string;
};

export type Result = { error?: string };

/** Contenido del QR de una tarjeta de acceso: `EDUMINDID1|<secreto>`. */
export const CARD_PREFIX = 'EDUMINDID1';

const MIN_CLAVE: Record<LocalRole, number> = { admin: 8, usuario: 4 };

function publico(u: UserRow): LocalUser {
	return {
		id: u.id,
		name: u.name,
		username: u.username,
		role: u.role,
		active: u.active,
		has_password: !!u.password_hash,
		has_card: !!u.card_hash,
		created_at: u.created_at
	};
}

async function allRows(): Promise<UserRow[]> {
	return transaction(['users'], 'readonly', (tx) => wait<UserRow[]>(tx.objectStore('users').getAll()));
}

const esAdminActivo = (u: UserRow) => u.role === 'admin' && u.active;

export async function listUsers(): Promise<LocalUser[]> {
	return (await allRows()).map(publico).sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function getUser(id: number): Promise<LocalUser | null> {
	const u = (await allRows()).find((x) => x.id === id);
	return u ? publico(u) : null;
}

export async function hasAdmin(): Promise<boolean> {
	return (await allRows()).some(esAdminActivo);
}

function normalizar(username: string): string {
	return username.trim().toLowerCase();
}

function validar(name: string, username: string): string | null {
	if (!name.trim()) return 'Escribe el nombre de la persona.';
	if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
		return 'El usuario debe tener de 3 a 30 letras, números, puntos o guiones, sin espacios.';
	}
	return null;
}

function validarClave(password: string, role: LocalRole): string | null {
	return password.length < MIN_CLAVE[role]
		? `La contraseña debe tener al menos ${MIN_CLAVE[role]} caracteres.`
		: null;
}

export async function createUser(input: {
	name: string;
	username: string;
	role: LocalRole;
	password: string;
}): Promise<Result & { id?: number }> {
	const username = normalizar(input.username);
	const error = validar(input.name, username);
	if (error) return { error };
	// Un docente puede no tener contraseña y entrar solo con su tarjeta.
	if (input.role === 'admin' || input.password) {
		const errorClave = validarClave(input.password, input.role);
		if (errorClave) return { error: errorClave };
	}
	const clave = input.password ? await hashPassword(input.password) : null;

	return transaction(['users'], 'readwrite', async (tx) => {
		const store = tx.objectStore('users');
		const rows = await wait<UserRow[]>(store.getAll());
		if (rows.some((u) => u.username === username)) return { error: `Ya existe el usuario «${username}».` };
		const id = await wait(
			store.add({
				name: input.name.trim(),
				username,
				role: input.role,
				active: true,
				password_hash: clave?.hash ?? null,
				password_salt: clave?.salt ?? null,
				card_hash: null,
				created_at: now()
			})
		);
		return { id: Number(id) };
	});
}

export async function updateUser(
	id: number,
	input: { name: string; username: string; role: LocalRole; active: boolean }
): Promise<Result> {
	const username = normalizar(input.username);
	const error = validar(input.name, username);
	if (error) return { error };
	return transaction(['users'], 'readwrite', async (tx) => {
		const store = tx.objectStore('users');
		const rows = await wait<UserRow[]>(store.getAll());
		const actual = rows.find((u) => u.id === id);
		if (!actual) return { error: 'Usuario no encontrado.' };
		if (rows.some((u) => u.id !== id && u.username === username)) return { error: `Ya existe el usuario «${username}».` };
		const nuevo: UserRow = { ...actual, name: input.name.trim(), username, role: input.role, active: input.active };
		// Nunca se puede dejar el dispositivo sin nadie que administre.
		if (esAdminActivo(actual) && !esAdminActivo(nuevo) && rows.filter(esAdminActivo).length === 1) {
			return { error: 'Es la única cuenta de administración activa: no se puede desactivar ni cambiar de perfil.' };
		}
		if (nuevo.role === 'admin' && !nuevo.password_hash) {
			return { error: 'Una cuenta de administración necesita contraseña. Asígnale una antes.' };
		}
		await wait(store.put(nuevo));
		return {};
	});
}

export async function setPassword(id: number, password: string): Promise<Result> {
	const actual = (await allRows()).find((u) => u.id === id);
	if (!actual) return { error: 'Usuario no encontrado.' };
	const error = validarClave(password, actual.role);
	if (error) return { error };
	const clave = await hashPassword(password);
	return transaction(['users'], 'readwrite', async (tx) => {
		const store = tx.objectStore('users');
		const fila = await wait<UserRow | undefined>(store.get(id));
		if (!fila) return { error: 'Usuario no encontrado.' };
		await wait(store.put({ ...fila, password_hash: clave.hash, password_salt: clave.salt }));
		return {};
	});
}

/**
 * Genera una tarjeta nueva y devuelve el texto de su QR. Solo se puede ver en
 * este momento: después solo queda su resumen. La tarjeta anterior deja de valer.
 */
export async function regenerateCard(id: number): Promise<{ payload?: string; error?: string }> {
	const token = randomToken();
	const card_hash = await sha256(token);
	return transaction(['users'], 'readwrite', async (tx) => {
		const store = tx.objectStore('users');
		const fila = await wait<UserRow | undefined>(store.get(id));
		if (!fila) return { error: 'Usuario no encontrado.' };
		await wait(store.put({ ...fila, card_hash }));
		return { payload: `${CARD_PREFIX}|${token}` };
	});
}

export async function deleteUser(id: number, currentUserId: number): Promise<Result> {
	if (id === currentUserId) return { error: 'No puedes eliminar tu propia cuenta mientras la usas.' };
	return transaction(['users', 'devices', 'spaces'], 'readwrite', async (tx) => {
		const store = tx.objectStore('users');
		const rows = await wait<UserRow[]>(store.getAll());
		const actual = rows.find((u) => u.id === id);
		if (!actual) return {};
		if (esAdminActivo(actual) && rows.filter(esAdminActivo).length === 1) {
			return { error: 'Es la única cuenta de administración activa: no se puede eliminar.' };
		}
		// Lo que tenía a su cargo no se borra: queda sin asignar.
		const devices = tx.objectStore('devices');
		for (const d of await wait<{ assigned_user_id?: number | null }[]>(devices.getAll())) {
			if (d.assigned_user_id === id) await wait(devices.put({ ...d, assigned_user_id: null }));
		}
		const spaces = tx.objectStore('spaces');
		for (const s of await wait<{ responsible_user_id?: number | null }[]>(spaces.getAll())) {
			if (s.responsible_user_id === id) await wait(spaces.put({ ...s, responsible_user_id: null }));
		}
		await wait(store.delete(id));
		return {};
	});
}

/* ------------------------------ Identificación ------------------------------ */
export async function verifyPassword(username: string, password: string): Promise<LocalUser | null> {
	const u = (await allRows()).find((x) => x.username === normalizar(username));
	if (!u || !u.active || !u.password_hash || !u.password_salt) return null;
	const { hash } = await hashPassword(password, u.password_salt);
	return hash === u.password_hash ? publico(u) : null;
}

/** ¿Lo leído es una tarjeta de acceso (y no la etiqueta de un equipo)? */
export function isCard(raw: string): boolean {
	return raw.trim().startsWith(CARD_PREFIX + '|');
}

export async function verifyCard(raw: string): Promise<LocalUser | null> {
	if (!isCard(raw)) return null;
	const token = raw.trim().slice(CARD_PREFIX.length + 1);
	if (!token) return null;
	const hash = await sha256(token);
	const u = (await allRows()).find((x) => x.card_hash === hash);
	return u && u.active ? publico(u) : null;
}

/* ---------------- Restaurar una copia sin sesión (contraseña perdida) ---------------- */
export type BackupAdmin = { id: number; name: string; username: string };

/** Cuentas de administración activas que trae una copia (sin sus claves). */
export function adminsInBackup(backup: Backup): BackupAdmin[] {
	return ((backup.users ?? []) as Partial<UserRow>[])
		.filter((u) => u.role === 'admin' && u.active === true && typeof u.id === 'number' && typeof u.username === 'string')
		.map((u) => ({ id: u.id!, name: String(u.name ?? u.username), username: u.username! }));
}

/**
 * Restaura una copia desde la pantalla de acceso, sin estar identificado, y
 * fija a la vez una contraseña nueva para una de sus cuentas de administración.
 *
 * - No es una puerta trasera: hace falta el archivo de copia, y lo que había en
 *   el navegador se sustituye ENTERO (también las tablas que la copia no trae),
 *   así que nunca da acceso a los datos anteriores.
 * - La contraseña se resume antes y se guarda en la misma transacción que la
 *   copia: o queda todo (datos y contraseña nueva) o no cambia nada. No hay
 *   estado intermedio sin contraseña.
 */
export async function restoreWithNewAdminPassword(backup: Backup, adminId: number, password: string): Promise<Result> {
	if (!adminsInBackup(backup).some((a) => a.id === adminId)) {
		return { error: 'Esa cuenta no es una cuenta de administración activa de la copia.' };
	}
	const error = validarClave(password, 'admin');
	if (error) return { error };
	const clave = await hashPassword(password);
	const users = (backup.users as UserRow[]).map((u) =>
		u.id === adminId ? { ...u, password_hash: clave.hash, password_salt: clave.salt } : u
	);
	await restoreBackup({ ...backup, users }, { vaciarAusentes: true });
	return {};
}
