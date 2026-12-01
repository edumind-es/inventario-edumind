# Cabeceras de seguridad de inventario.edumind.es (edición PWA de Inventario EDUmind)
#
# Van en un .inc porque nginx DESCARTA todas las cabeceras heredadas del
# bloque `server` en cuanto un `location` declara su propio `add_header`.
#
# camera en (self) a propósito: el escáner de QR y de números de serie la necesita.
# La Content-Security-Policy completa NO va aquí: la lleva index.html en una
# etiqueta <meta> que genera SvelteKit con el hash de su script de arranque
# (svelte.config.js). Aquí solo frame-ancestors, que en <meta> no tiene efecto.

add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(self), microphone=(), geolocation=()" always;
add_header Content-Security-Policy "frame-ancestors 'self'" always;
