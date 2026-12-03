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
function toView(d: Device, categories: Category[]): DeviceView {
	const c = categories.find((x) => x.id === d.category_id);
	return {
		...d,
		category_name: c?.name ?? null,
		category_code: c?.code ?? null,
		category_color: c?.color ?? null,
		// Los préstamos llegan en la fase 2.
		holder_name: null,
		checkout_at: null,
		due_at: null
	};
}

async function allViews(): Promise<DeviceView[]> {
	const [devices, categories] = await transaction(['devices', 'categories'], 'readonly', (tx) =>
		Promise.all([
			wait<Device[]>(tx.objectStore('devices').getAll()),
			wait<Category[]>(tx.objectStore('categories').getAll())
		])
	);
	return devices.map((d) => toView(d, categories));
}

export async function listDevices(filters: DeviceFilters = {}): Promise<DeviceView[]> {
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

export async function getDeviceView(id: number): Promise<DeviceView | null> {
	return (await allViews()).find((d) => d.id === id) ?? null;
}

export async function getDeviceByCode(code: string): Promise<DeviceView | null> {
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

export async function createDevice(input: DeviceInput): Promise<Result & { id?: number }> {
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
		const id = await wait(store.add({ ...input, code, created_at: fecha, updated_at: fecha }));
		return { id: Number(id) };
	});
}

export async function updateDevice(id: number, input: DeviceInput): Promise<Result> {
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
		await wait(store.put({ ...current, ...input, status, updated_at: now() }));
		return {};
	});
}

export async function deleteDevice(id: number): Promise<void> {
	await transaction(['devices'], 'readwrite', (tx) => wait(tx.objectStore('devices').delete(id)));
}

export async function deviceCounts() {
	const devices = await allViews();
	const cuenta = (s: DeviceStatus) => devices.filter((d) => d.status === s).length;
	return {
		total: devices.length,
		disponibles: cuenta('disponible'),
		mantenimiento: cuenta('mantenimiento'),
		baja: cuenta('baja')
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
const BACKUP_FORMAT = 2;

export type Backup = {
	app: typeof BACKUP_APP;
	format: number;
	exported_at: string;
	categories: unknown[];
	devices: unknown[];
	settings: unknown[];
	/** Ausente en copias de formato 1: al restaurarlas se conservan los usuarios actuales. */
	users?: unknown[];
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
		users: await wait(tx.objectStore('users').getAll())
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
	return { backup: b as Backup };
}

/** SUSTITUYE todo el inventario de este navegador por el de la copia. */
export async function restoreBackup(backup: Backup): Promise<void> {
	await transaction(STORES, 'readwrite', async (tx) => {
		for (const name of STORES) {
			const rows = backup[name];
			if (!rows) continue; // copia antigua sin esa tabla: se deja como está
			const store = tx.objectStore(name);
			await wait(store.clear());
			for (const row of rows) await wait(store.put(row));
		}
	});
}
