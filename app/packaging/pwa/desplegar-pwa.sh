#!/usr/bin/env bash
# Publica la edición PWA: compila y copia app/build-pwa a la carpeta que sirve Nginx.
# Uso:  bash packaging/pwa/desplegar-pwa.sh [carpeta_destino]
# No toca Nginx ni certificados. Se ejecuta a mano; no hay despliegue automático.
set -e

DESTINO="${1:-/var/www/inventario_pwa}"
cd "$(dirname "$0")/../.."

echo "▸ Compilando la PWA…"
npm run build:pwa

if [ ! -f build-pwa/index.html ] || [ ! -f build-pwa/service-worker.js ]; then
	echo "✖ La compilación no generó index.html o service-worker.js. No se publica." >&2
	exit 1
fi

echo "▸ Copiando a $DESTINO"
mkdir -p "$DESTINO"
# --delete quita archivos de versiones anteriores; --delay-updates cambia todo al final.
rsync -a --delete --delay-updates build-pwa/ "$DESTINO"/

echo "✔ Publicado en $DESTINO"
