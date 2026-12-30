/**
 * Consultas y operaciones de la edición PWA (equivalente a
 * $lib/server/queries.ts, pero sobre IndexedDB y asíncrono).
 * Las pantallas de src/routes-pwa solo llaman a estas funciones.
 */
import { STORES, now, transaction, wait } from './db';
import type { DeviceInput } from '$lib/device-input';
import type { Category, Device, DeviceStatus, DeviceView } from '$lib/types';

export type { DeviceInput };
export type Result = { error?: string };
export type CategoryCount = Category & { device_count: number };
export type DeviceFilters = { search?: string; status?: string; categoryId?: number };

/**
 * Asignación habitual de un equipo (no es un préstamo): a un docente o a un
 * aula, nunca a los dos. En formularios viaja como «u:3», «s:2» o vacío.
 */
type Assignment = { assigned_user_id: number | null; assigned_space_id: number | null };
type DeviceRow = Device & Partial<Assignment>;
export type LocalDeviceView = DeviceView & Assignment & { assigned: string; assigned_label: string | null };

export type Space = {
	id: number;
	name: string;
	/** Docente responsable (coordinación del espacio, equipo, dirección…). */
	responsible_user_id: number | null;
	/** En calidad de qué responde: «Coordinación TIC», «Tutoría de 3.º A»… */
	responsible_role: string;
	notes: string | null;
	created_at: string;
};
export type SpaceView = Space & { responsible_name: string | null; device_count: number };
export type Assignee = { value: string; label: string; group: string };

type PersonRow = { id: number; name: string; active: boolean };
/** Lo mínimo de una cesión para saber quién tiene el equipo (ver ./loans.ts). */
type LoanBrief = {
	device_id: number;
	status: string;
	borrower_name: string;
	checkout_at: string | null;
	due_at: string | null;
};

function parseAssigned(value: string | null | undefined): Assignment {
	const m = /^([us]):(\d+)$/.exec(value ?? '');
	return {
		assigned_user_id: m?.[1] === 'u' ? Number(m[2]) : null,
		assigned_space_id: m?.[1] === 's' ? Number(m[2]) : null
	};
}

type SettingRow = { key: string; value: string };

const mismoCodigo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/* ------------------------------ Categorías ------------------------------ */
export async function listCategories(): Promise<Category[]> {
	const rows = await transaction(['categories'], 'readonly', (tx) =>
		wait<Category[]>(tx.objectStore('categories').getAll())
	);
	return rows.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function listCategoriesWithCount(): Promise<CategoryCount[]> {
	const [categories, devices] = await transaction(['categories', 'devices'], 'readonly', (tx) =>
		Promise.all([
			wait<Category[]>(tx.objectStore('categories').getAll()),
			wait<Device[]>(tx.objectStore('devices').getAll())
		])
	);
	return categories
		.map((c) => ({ ...c, device_count: devices.filter((d) => d.category_id === c.id).length }))
		.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function addCategory(input: { code: string; name: string; color: string }): Promise<Result> {
	const code = input.code.trim().toUpperCase();
	const name = input.name.trim();
	if (!/^[A-Z0-9]{2,5}$/.test(code)) return { error: 'El código debe tener de 2 a 5 letras o números.' };
	if (!name) return { error: 'Escribe el nombre de la categoría.' };
	return transaction(['categories'], 'readwrite', async (tx) => {
		const store = tx.objectStore('categories');
		const all = await wait<Category[]>(store.getAll());
		if (all.some((c) => mismoCodigo(c.code, code))) return { error: `Ya existe la categoría con código ${code}.` };
		await wait(store.add({ code, name, color: input.color || '#0f766e', created_at: now() }));
		return {};
	});
}

export async function deleteCategory(id: number): Promise<Result> {
	return transaction(['categories', 'devices'], 'readwrite', async (tx) => {
		const devices = await wait<Device[]>(tx.objectStore('devices').getAll());
		const enUso = devices.filter((d) => d.category_id === id).length;
		if (enUso > 0) return { error: `No se puede eliminar: hay ${enUso} equipo(s) en esta categoría.` };
		await wait(tx.objectStore('categories').delete(id));
		return {};
	});
}

/* -------------------------------- Equipos -------------------------------- */
function toView(
	d: DeviceRow,
	categories: Category[],
	people: PersonRow[],
	spaces: Space[],
	loans: LoanBrief[]
): LocalDeviceView {
	const cesion = loans.find((l) => l.device_id === d.id && l.status === 'abierta');
	const c = categories.find((x) => x.id === d.category_id);
	const persona = people.find((u) => u.id === d.assigned_user_id);
	const aula = spaces.find((s) => s.id === d.assigned_space_id);
	return {
		...d,
		assigned_user_id: persona ? persona.id : null,
		assigned_space_id: !persona && aula ? aula.id : null,
		assigned: persona ? `u:${persona.id}` : aula ? `s:${aula.id}` : '',
		assigned_label: persona ? persona.name : aula ? `Aula: ${aula.name}` : null,
		category_name: c?.name ?? null,
		category_code: c?.code ?? null,
		category_color: c?.color ?? null,
		holder_name: cesion?.borrower_name ?? null,
		checkout_at: cesion?.checkout_at ?? null,
		due_at: cesion?.due_at ?? null
	};
}

async function allViews(): Promise<LocalDeviceView[]> {
	const [devices, categories, people, spaces, loans] = await transaction(
		['devices', 'categories', 'users', 'spaces', 'loans'],
		'readonly',
		(tx) =>
			Promise.all([
				wait<DeviceRow[]>(tx.objectStore('devices').getAll()),
				wait<Category[]>(tx.objectStore('categories').getAll()),
				wait<PersonRow[]>(tx.objectStore('users').getAll()),
				wait<Space[]>(tx.objectStore('spaces').getAll()),
				wait<LoanBrief[]>(tx.objectStore('loans').getAll())
			])
	);
	return devices.map((d) => toView(d, categories, people, spaces, loans));
}

export async function listDevices(filters: DeviceFilters = {}): Promise<LocalDeviceView[]> {
	const q = filters.search?.trim().toLowerCase();
	return (await allViews())
		.filter((d) => {
			if (filters.status && d.status !== filters.status) return false;
			if (filters.categoryId && d.category_id !== filters.categoryId) return false;
			if (!q) return true;
			return [d.code, d.name, d.brand, d.model, d.serial].some((v) => v?.toLowerCase().includes(q));
		})
		.sort((a, b) => a.code.localeCompare(b.code));
}

export async function getDeviceView(id: number): Promise<LocalDeviceView | null> {
	return (await allViews()).find((d) => d.id === id) ?? null;
}

export async function getDeviceByCode(code: string): Promise<LocalDeviceView | null> {
	return (await allViews()).find((d) => mismoCodigo(d.code, code)) ?? null;
}

/** Siguiente código libre para la categoría: PREFIJO-0001, 0002… */
function nextDeviceCode(categoryCode: string, devices: Device[]): string {
	const prefix = categoryCode.toUpperCase();
	let max = 0;
	for (const d of devices) {
		if (!d.code.toUpperCase().startsWith(prefix + '-')) continue;
		const m = d.code.match(/-(\d+)$/);
		if (m) max = Math.max(max, parseInt(m[1], 10));
	}
	return `${prefix}-${String(max + 1).padStart(4, '0')}`;
}

export async function createDevice(input: DeviceInput, assigned = ''): Promise<Result & { id?: number }> {
	if (!input.category_id) return { error: 'Selecciona una categoría.' };
	return transaction(['devices', 'categories'], 'readwrite', async (tx) => {
		const store = tx.objectStore('devices');
		const devices = await wait<Device[]>(store.getAll());
		let code = input.code;
		if (!code) {
			const cat = await wait<Category | undefined>(tx.objectStore('categories').get(input.category_id!));
			if (!cat) return { error: 'Categoría no válida.' };
			code = nextDeviceCode(cat.code, devices);
		}
		if (devices.some((d) => mismoCodigo(d.code, code))) return { error: `Ya existe un equipo con el código ${code}.` };
		const fecha = now();
		const id = await wait(
			store.add({ ...input, ...parseAssigned(assigned), code, created_at: fecha, updated_at: fecha })
		);
		return { id: Number(id) };
	});
}

export async function updateDevice(id: number, input: DeviceInput, assigned = ''): Promise<Result> {
	if (!input.code) return { error: 'El código es obligatorio.' };
	return transaction(['devices'], 'readwrite', async (tx) => {
		const store = tx.objectStore('devices');
		const devices = await wait<Device[]>(store.getAll());
		const current = devices.find((d) => d.id === id);
		if (!current) return { error: 'Equipo no encontrado.' };
		if (devices.some((d) => d.id !== id && mismoCodigo(d.code, input.code))) {
			return { error: `Ya existe otro equipo con el código ${input.code}.` };
		}
		// «Prestado» solo lo cambia el flujo de préstamos.
		const status: DeviceStatus = current.status === 'prestado' ? 'prestado' : input.status;
		await wait(store.put({ ...current, ...input, ...parseAssigned(assigned), status, updated_at: now() }));
		return {};
	});
}

export async function deleteDevice(id: number): Promise<Result> {
	return transaction(['devices', 'loans'], 'readwrite', async (tx) => {
		const loans = tx.objectStore('loans');
		const suyas = (await wait<(LoanBrief & { id: number })[]>(loans.getAll())).filter((l) => l.device_id === id);
		// Con una cesión firmada y sin devolver, el equipo está en manos de alguien.
		if (suyas.some((l) => l.status === 'abierta')) {
			return { error: 'Este equipo está prestado. Registra antes su devolución.' };
		}
		// Las solicitudes sin firmar se anulan; las cesiones cerradas quedan como historial.
		for (const l of suyas.filter((l) => l.status === 'pendiente')) await wait(loans.delete(l.id));
		await wait(tx.objectStore('devices').delete(id));
		return {};
	});
}

export async function deviceCounts() {
	const devices = await allViews();
	const cuenta = (s: DeviceStatus) => devices.filter((d) => d.status === s).length;
	return {
		total: devices.length,
		disponibles: cuenta('disponible'),
		prestados: cuenta('prestado'),
		mantenimiento: cuenta('mantenimiento'),
		baja: cuenta('baja')
	};
}

/* --------------------------------- Aulas --------------------------------- */
export async function listSpaces(): Promise<SpaceView[]> {
	const [spaces, people, devices] = await transaction(['spaces', 'users', 'devices'], 'readonly', (tx) =>
		Promise.all([
			wait<Space[]>(tx.objectStore('spaces').getAll()),
			wait<PersonRow[]>(tx.objectStore('users').getAll()),
			wait<DeviceRow[]>(tx.objectStore('devices').getAll())
		])
	);
	return spaces
		.map((s) => ({
			...s,
			responsible_name: people.find((u) => u.id === s.responsible_user_id)?.name ?? null,
			device_count: devices.filter((d) => d.assigned_space_id === s.id).length
		}))
		.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function saveSpace(input: {
	id?: number;
	name: string;
	responsible_user_id: number | null;
	responsible_role: string;
	notes: string;
}): Promise<Result> {
	const name = input.name.trim();
	if (!name) return { error: 'Escribe el nombre del aula o espacio.' };
	return transaction(['spaces'], 'readwrite', async (tx) => {
		const store = tx.objectStore('spaces');
		const all = await wait<Space[]>(store.getAll());
		if (all.some((s) => s.id !== input.id && s.name.toLowerCase() === name.toLowerCase())) {
			return { error: `Ya existe un espacio llamado «${name}».` };
		}
		const datos = {
			name,
			responsible_user_id: input.responsible_user_id,
			responsible_role: input.responsible_role.trim(),
			notes: input.notes.trim() || null
		};
		if (input.id) {
			const actual = all.find((s) => s.id === input.id);
			if (!actual) return { error: 'Espacio no encontrado.' };
			await wait(store.put({ ...actual, ...datos }));
		} else {
			await wait(store.add({ ...datos, created_at: now() }));
		}
		return {};
	});
}

/** Elimina el aula; sus equipos no se borran, quedan sin asignar. */
export async function deleteSpace(id: number): Promise<void> {
	await transaction(['spaces', 'devices'], 'readwrite', async (tx) => {
		const devices = tx.objectStore('devices');
		for (const d of await wait<DeviceRow[]>(devices.getAll())) {
			if (d.assigned_space_id === id) await wait(devices.put({ ...d, assigned_space_id: null }));
		}
		await wait(tx.objectStore('spaces').delete(id));
	});
}

/** Docentes activos y aulas, para el desplegable «Asignado a» del equipo. */
export async function listAssignees(): Promise<Assignee[]> {
	const [people, spaces] = await transaction(['users', 'spaces'], 'readonly', (tx) =>
		Promise.all([
			wait<PersonRow[]>(tx.objectStore('users').getAll()),
			wait<Space[]>(tx.objectStore('spaces').getAll())
		])
	);
	const porNombre = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, 'es');
	return [
		...spaces.sort(porNombre).map((s) => ({ value: `s:${s.id}`, label: s.name, group: 'Aulas y espacios' })),
		...people
			.filter((u) => u.active)
			.sort(porNombre)
			.map((u) => ({ value: `u:${u.id}`, label: u.name, group: 'Personas' }))
	];
}

/** Lo que tiene a su cargo una persona: equipos a su nombre y aulas de las que responde. */
export async function devicesInCharge(userId: number) {
	const [devices, spaces] = await Promise.all([allViews(), listSpaces()]);
	const porCodigo = (a: LocalDeviceView, b: LocalDeviceView) => a.code.localeCompare(b.code);
	return {
		own: devices.filter((d) => d.assigned_user_id === userId).sort(porCodigo),
		spaces: spaces
			.filter((s) => s.responsible_user_id === userId)
			.map((s) => ({ space: s, devices: devices.filter((d) => d.assigned_space_id === s.id).sort(porCodigo) }))
	};
}

/* -------------------------------- Ajustes -------------------------------- */
export async function getSetting(key: string, fallback = ''): Promise<string> {
	const row = await transaction(['settings'], 'readonly', (tx) =>
		wait<SettingRow | undefined>(tx.objectStore('settings').get(key))
	);
	return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
	await transaction(['settings'], 'readwrite', (tx) => wait(tx.objectStore('settings').put({ key, value })));
}

/* --------------------------- Copia de seguridad --------------------------- */
const BACKUP_APP = 'inventario-edumind-pwa';
// Formato 1: categorías, equipos y ajustes. Formato 2: además, usuarios
// (con sus claves ya cifradas; la copia no contiene contraseñas ni tarjetas).
// Formato 3: además, aulas. Formato 4: además, cesiones, con las firmas y las
// fotos de los documentos firmados (datos personales: guardar la copia a buen recaudo).
const BACKUP_FORMAT = 4;

export type Backup = {
	app: typeof BACKUP_APP;
	format: number;
	exported_at: string;
	categories: unknown[];
	devices: unknown[];
	settings: unknown[];
	/** Ausente en copias de formato 1: al restaurarlas se conservan los usuarios actuales. */
	users?: unknown[];
	/** Ausente en copias anteriores al formato 3: al restaurarlas se conservan las aulas actuales. */
	spaces?: unknown[];
	/** Ausente en copias anteriores al formato 4: al restaurarlas se conservan las cesiones actuales. */
	loans?: unknown[];
};

/** Todo el inventario en un objeto que se guarda como archivo JSON. */
export async function exportBackup(): Promise<Backup> {
	const exported_at = now();
	await setSetting('last_backup_at', exported_at);
	return transaction(STORES, 'readonly', async (tx) => ({
		app: BACKUP_APP,
		format: BACKUP_FORMAT,
		exported_at,
		categories: await wait(tx.objectStore('categories').getAll()),
		devices: await wait(tx.objectStore('devices').getAll()),
		settings: await wait(tx.objectStore('settings').getAll()),
		users: await wait(tx.objectStore('users').getAll()),
		spaces: await wait(tx.objectStore('spaces').getAll()),
		loans: await wait(tx.objectStore('loans').getAll())
	}));
}

/** Comprueba que el archivo es una copia de esta app antes de tocar nada. */
export function checkBackup(data: unknown): { backup?: Backup; error?: string } {
	const b = data as Partial<Backup> | null;
	if (!b || typeof b !== 'object' || b.app !== BACKUP_APP) {
		return { error: 'El archivo no es una copia de seguridad de Inventario EDUmind.' };
	}
	if (typeof b.format !== 'number' || b.format < 1 || b.format > BACKUP_FORMAT) {
		return { error: 'La copia es de una versión más nueva de la app. Actualiza Inventario y vuelve a intentarlo.' };
	}
	if (![b.categories, b.devices, b.settings].every(Array.isArray)) {
		return { error: 'La copia está incompleta o dañada.' };
	}
	const conId = (filas: unknown[]) => filas.every((f) => typeof (f as { id?: unknown })?.id === 'number');
	const conClave = (b.settings as unknown[]).every((f) => typeof (f as { key?: unknown })?.key === 'string');
	if (!conId(b.categories!) || !conId(b.devices!) || !conClave) {
		return { error: 'La copia está incompleta o dañada.' };
	}
	if (b.users !== undefined) {
		const usuarios = b.users as { role?: unknown; active?: unknown }[];
		if (!Array.isArray(usuarios) || !conId(usuarios)) return { error: 'La copia está incompleta o dañada.' };
		// Sin nadie que administre, la app quedaría bloqueada tras restaurar.
		if (!usuarios.some((u) => u.role === 'admin' && u.active === true)) {
			return { error: 'La copia no contiene ninguna cuenta de administración activa. No se restaura.' };
		}
	}
	for (const tabla of [b.spaces, b.loans]) {
		if (tabla !== undefined && (!Array.isArray(tabla) || !conId(tabla))) {
			return { error: 'La copia está incompleta o dañada.' };
		}
	}
	return { backup: b as Backup };
}

/** Lee un archivo elegido por la persona y comprueba que es una copia válida. No toca nada. */
export async function readBackupFile(file: File): Promise<{ backup?: Backup; error?: string }> {
	try {
		return checkBackup(JSON.parse(await file.text()));
	} catch {
		return { error: 'No se pudo leer el archivo: no es una copia válida.' };
	}
}

/** Qué contiene una copia, en una frase, para enseñarlo antes de confirmar. */
export function backupSummary(backup: Backup): string {
	const usuarios = backup.users ? ` y ${backup.users.length} usuario(s)` : '';
	return `${backup.devices.length} equipo(s), ${backup.categories.length} categoría(s)${usuarios}`;
}

/**
 * SUSTITUYE todo el inventario de este navegador por el de la copia, en una
 * sola transacción: o se guarda entera o no cambia nada.
 * Con `vaciarAusentes`, las tablas que la copia no trae se vacían en lugar de
 * conservarse (restauración sin sesión: no debe sobrevivir nada de lo que había).
 */
export async function restoreBackup(backup: Backup, opciones: { vaciarAusentes?: boolean } = {}): Promise<void> {
	await transaction(STORES, 'readwrite', async (tx) => {
		for (const name of STORES) {
			const rows = backup[name];
			if (!rows && !opciones.vaciarAusentes) continue; // copia antigua sin esa tabla: se deja como está
			const store = tx.objectStore(name);
			await wait(store.clear());
			for (const row of rows ?? []) await wait(store.put(row));
		}
	});
}
