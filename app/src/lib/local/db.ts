/**
 * Base de datos de la edición PWA — Inventario EDUmind
 * =====================================================================
 * IndexedDB del navegador (sin librerías). Los datos viven SOLO en este
 * navegador y en este equipo: no se envían a ningún servidor.
 *
 * Mismas tablas y campos que la edición con servidor ($lib/server/db.ts)
 * para que las pantallas y los tipos de $lib/types sirvan en las dos.
 * Versión 1: categorías, equipos y ajustes. Versión 2: usuarios (acceso por
 * perfil). Versión 3: aulas. Versión 4: cesiones. Para añadir almacenes: subir DB_VERSION y
 * crearlos en `migrate`.
 */
const DB_NAME = 'inventario-edumind';
const DB_VERSION = 4;

export type StoreName = 'categories' | 'devices' | 'settings' | 'users' | 'spaces' | 'loans';
export const STORES: StoreName[] = ['categories', 'devices', 'settings', 'users', 'spaces', 'loans'];

/** Fecha en el mismo formato que SQLite: `YYYY-MM-DD HH:MM:SS` en UTC. */
export function now(): string {
	return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

const DEFAULT_CATEGORIES: [string, string, string][] = [
	['POR', 'Portátil', '#0f766e'],
	['TAB', 'Tablet', '#7c3aed'],
	['SOB', 'Ordenador de sobremesa', '#1d4ed8'],
	['PRO', 'Proyector', '#c2410c'],
	['MON', 'Monitor', '#0891b2'],
	['PDI', 'Pizarra digital', '#be123c'],
	['IMP', 'Impresora', '#4d7c0f'],
	['ROB', 'Robótica', '#a16207'],
	['PER', 'Periférico', '#475569'],
	['OTR', 'Otros', '#64748b']
];

function migrate(db: IDBDatabase, tx: IDBTransaction, oldVersion: number) {
	if (oldVersion < 1) {
		const categories = db.createObjectStore('categories', { keyPath: 'id', autoIncrement: true });
		db.createObjectStore('devices', { keyPath: 'id', autoIncrement: true });
		db.createObjectStore('settings', { keyPath: 'key' });

		// Datos por defecto, como en la edición con servidor.
		const created_at = now();
		for (const [code, name, color] of DEFAULT_CATEGORIES) categories.add({ code, name, color, created_at });
		tx.objectStore('settings').add({ key: 'center_name', value: 'Centro Educativo' });
	}
	if (oldVersion < 2) {
		// Personas que usan la app en este dispositivo (administración y docentes).
		db.createObjectStore('users', { keyPath: 'id', autoIncrement: true });
	}
	if (oldVersion < 3) {
		// Aulas y otros espacios del centro, con su responsable.
		db.createObjectStore('spaces', { keyPath: 'id', autoIncrement: true });
	}
	if (oldVersion < 4) {
		// Cesiones de equipos, con la firma o la foto del documento firmado.
		db.createObjectStore('loans', { keyPath: 'id', autoIncrement: true });
	}
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
	if (dbPromise) return dbPromise;
	dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION);
		request.onupgradeneeded = (event) => migrate(request.result, request.transaction!, event.oldVersion);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
		request.onblocked = () => reject(new Error('Cierra las otras pestañas de Inventario y recarga.'));
	});
	// Pide al navegador que no borre estos datos si anda corto de espacio.
	// Es una petición: puede denegarla. Por eso existe la copia de seguridad.
	navigator.storage?.persist?.().catch(() => {});
	return dbPromise;
}

/** Convierte una petición de IndexedDB en promesa. */
export function wait<T>(request: IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

/**
 * Ejecuta `work` dentro de una transacción y resuelve cuando se ha guardado
 * de verdad (evento `complete`), no solo cuando termina la función.
 */
export async function transaction<T>(
	stores: StoreName[],
	mode: IDBTransactionMode,
	work: (tx: IDBTransaction) => Promise<T>
): Promise<T> {
	const db = await openDb();
	const tx = db.transaction(stores, mode);
	const done = new Promise<void>((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
		tx.onabort = () => reject(tx.error ?? new Error('Operación cancelada.'));
	});
	try {
		const result = await work(tx);
		await done;
		return result;
	} catch (e) {
		try {
			tx.abort();
		} catch {
			/* ya estaba cerrada */
		}
		done.catch(() => {});
		throw e;
	}
}
