/// <reference types="@sveltejs/kit" />
/// <reference lib="webworker" />
/*
 * Service worker de la edición PWA — Inventario EDUmind
 * -------------------------------------------------------------
 * Guarda la aplicación completa (código, estilos, iconos) en la caché del
 * navegador la primera vez que se abre con conexión. A partir de ahí la app
 * arranca sin red. Los DATOS no pasan por aquí: viven en IndexedDB.
 */
import { build, files, version, base } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;

// Una caché por versión compilada: al publicar una versión nueva se descarga
// entera y la anterior se borra.
const CACHE = `inventario-edumind-${version}`;
// Página única (SPA): sirve cualquier dirección de la app.
const SHELL = `${base}/`;
const ASSETS = [...build, ...files, SHELL];

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(ASSETS))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== sw.location.origin) return;

	event.respondWith(
		(async () => {
			const cache = await caches.open(CACHE);
			// Navegación (abrir o recargar una pantalla): siempre la página única.
			if (request.mode === 'navigate') {
				return (await cache.match(SHELL)) ?? fetch(request);
			}
			// Resto: primero la caché; si no está, la red.
			return (await cache.match(request)) ?? fetch(request);
		})()
	);
});
