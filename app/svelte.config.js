import adapterNode from '@sveltejs/adapter-node';
import adapterStatic from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { cpSync, rmSync } from 'node:fs';

/**
 * Dos ediciones de la misma app, elegidas con EDUMIND_TARGET:
 *   (sin variable)       → edición con servidor Node y SQLite (la de los paquetes).
 *   EDUMIND_TARGET=pwa   → edición PWA: web estática, datos en el navegador, offline.
 * La PWA tiene sus propias rutas (src/routes-pwa) y reutiliza src/lib.
 */
const PWA = process.env.EDUMIND_TARGET === 'pwa';

/** @type {import('@sveltejs/kit').Config} */
const servidor = {
	preprocess: vitePreprocess(),
	kit: {
		// Salida en build/ (la lee scripts/server.mjs). Sin precompresión: el
		// paquete ya va comprimido y Node sirve en red local.
		adapter: adapterNode({ out: 'build', precompress: true }),
		// El service worker vive en static/ y se registra a mano desde app.html
		// (no cachea nada; solo habilita la instalación PWA).
		serviceWorker: { register: false }
	}
};

/** @returns {import('@sveltejs/kit').Config} */
function pwa() {
	// static/service-worker.js (el mínimo de la edición con servidor) chocaría con
	// el service worker que genera SvelteKit: se copia static/ sin ese fichero.
	const estaticos = '.svelte-kit-pwa/static';
	rmSync(estaticos, { recursive: true, force: true });
	cpSync('static', estaticos, {
		recursive: true,
		filter: (origen) => !origen.endsWith('service-worker.js')
	});

	return {
		preprocess: vitePreprocess(),
		kit: {
			// index.html sirve cualquier dirección (SPA): las pantallas se pintan en el navegador.
			adapter: adapterStatic({ pages: 'build-pwa', assets: 'build-pwa', fallback: 'index.html' }),
			outDir: '.svelte-kit-pwa',
			// Por si se publica en una subcarpeta (p. ej. EDUMIND_BASE=/inventario).
			paths: { base: process.env.EDUMIND_BASE ?? '' },
			files: {
				assets: estaticos,
				routes: 'src/routes-pwa',
				appTemplate: 'src/app-pwa.html',
				serviceWorker: 'src/service-worker-pwa',
				// Sin hooks de servidor: no hay sesión ni base de datos SQLite.
				hooks: { server: 'src/hooks.pwa.server' }
			},
			serviceWorker: { register: true },
			// Política de contenido en una etiqueta <meta> de index.html: SvelteKit
			// añade el hash de su script de arranque. Nginx no envía otra CSP.
			csp: {
				mode: 'hash',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					// Hay estilos en atributos (colores de categoría).
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:'],
					'connect-src': ['self'],
					'worker-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self']
				}
			}
		}
	};
}

export default PWA ? pwa() : servidor;
