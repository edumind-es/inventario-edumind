/**
 * Sesión de la edición PWA. Vive en la pestaña (sessionStorage): al cerrarla
 * hay que volver a identificarse. Pensada para un dispositivo compartido.
 */
import { olvidar } from './memoria.svelte';
import { getUser, hasAdmin, verifyCard, verifyPassword, type LocalRole, type LocalUser } from './users';

export type Portal = 'admin' | 'cesion';

const CLAVE_SESION = 'inventario-sesion';
/** Minutos sin tocar la pantalla tras los que se cierra la sesión. */
export const MINUTOS_INACTIVIDAD = 10;

export const auth = $state<{
	ready: boolean;
	hasAdmin: boolean;
	user: LocalUser | null;
	portal: Portal;
	notice: string | null;
}>({ ready: false, hasAdmin: false, user: null, portal: 'cesion', notice: null });

let ultimaActividad = Date.now();

function guardar() {
	try {
		if (auth.user) sessionStorage.setItem(CLAVE_SESION, JSON.stringify({ id: auth.user.id, portal: auth.portal }));
		else sessionStorage.removeItem(CLAVE_SESION);
	} catch {
		/* sin sessionStorage la sesión dura hasta recargar */
	}
}

/** Lee el estado al arrancar la app (y tras restaurar una copia). */
export async function initAuth() {
	auth.hasAdmin = await hasAdmin();
	let guardada: { id?: number; portal?: Portal } = {};
	try {
		guardada = JSON.parse(sessionStorage.getItem(CLAVE_SESION) ?? '{}');
	} catch {
		/* se ignora */
	}
	const user = typeof guardada.id === 'number' ? await getUser(guardada.id) : null;
	auth.user = user?.active ? user : null;
	auth.portal = auth.user?.role === 'admin' && guardada.portal === 'admin' ? 'admin' : 'cesion';
	guardar();
	ultimaActividad = Date.now();
	auth.ready = true;
}

/** Pantalla de inicio que corresponde al perfil y al portal elegido. */
export function homeFor(role: LocalRole, portal: Portal): string {
	return role === 'admin' && portal === 'admin' ? '/' : '/cesion';
}

function abrir(user: LocalUser | null, portal: Portal): string | null {
	if (!user) return 'No se ha podido identificar. Revisa los datos o la tarjeta.';
	if (portal === 'admin' && user.role !== 'admin') {
		return `${user.name}: tu perfil no tiene acceso a Administración. Entra por «Cesión de equipos».`;
	}
	auth.user = user;
	auth.portal = portal;
	auth.notice = null;
	ultimaActividad = Date.now();
	guardar();
	return null;
}

/** Devuelven un mensaje de error, o null si se ha entrado. */
export async function loginWithPassword(username: string, password: string, portal: Portal) {
	return abrir(await verifyPassword(username, password), portal);
}
export async function loginWithCard(raw: string, portal: Portal) {
	return abrir(await verifyCard(raw), portal);
}

export function logout(notice: string | null = null) {
	auth.user = null;
	auth.portal = 'cesion';
	auth.notice = notice;
	olvidar(); // dispositivo compartido: lo buscado no pasa a la siguiente persona
	guardar();
}

export function touch() {
	ultimaActividad = Date.now();
}

/** Cierra la sesión si lleva demasiado tiempo sin uso. Lo llama el layout cada poco. */
export function checkIdle() {
	if (auth.user && Date.now() - ultimaActividad > MINUTOS_INACTIVIDAD * 60_000) {
		logout(`Sesión cerrada tras ${MINUTOS_INACTIVIDAD} minutos sin uso.`);
	}
}

/* ------------------------------ Permisos por perfil ------------------------------ */
const SIN_SESION = ['/acceso', '/setup'];

/** Un docente solo ve cesión (y sus documentos), escáner y la ficha de un equipo. */
function permitidoDocente(path: string): boolean {
	return path === '/scan' || /^\/cesion(\/\d+)?$/.test(path) || /^\/devices\/\d+$/.test(path);
}

/** A dónde hay que ir en lugar de `path`, o null si se puede ver. */
export function redirectFor(path: string): string | null {
	if (!auth.hasAdmin) return path === '/setup' ? null : '/setup';
	if (!auth.user) return path === '/acceso' ? null : '/acceso';
	if (SIN_SESION.includes(path)) return homeFor(auth.user.role, auth.portal);
	if (auth.user.role !== 'admin' && !permitidoDocente(path)) return '/cesion';
	return null;
}

export const isBare = (path: string) => SIN_SESION.includes(path);
