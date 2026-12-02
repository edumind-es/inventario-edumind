#!/usr/bin/env bash
# Activa inventario.edumind.es en Nginx: cabeceras, certificado y bloque del sitio.
# Uso:  sudo bash packaging/pwa/activar-nginx.sh
#
# Se ejecuta UNA vez, a mano. No sobrescribe nada: si ya existe alguno de los
# archivos en /etc/nginx, se detiene. Antes de cada recarga comprueba la
# configuración con `nginx -t`; si falla, desactiva el sitio y no recarga.
set -e

DOMINIO="inventario.edumind.es"
AQUI="$(dirname "$(readlink -f "$0")")"
DISPONIBLES=/etc/nginx/sites-available
ACTIVOS=/etc/nginx/sites-enabled
CONF="$DISPONIBLES/$DOMINIO.conf"
CABECERAS="$DISPONIBLES/inventario-security-headers.inc"
ENLACE="$ACTIVOS/$DOMINIO.conf"
CERT="/etc/letsencrypt/live/$DOMINIO/fullchain.pem"

if [ "$(id -u)" != 0 ]; then
	echo "✖ Hay que ejecutarlo con sudo." >&2
	exit 1
fi
if [ ! -f /var/www/inventario_pwa/index.html ]; then
	echo "✖ No hay PWA publicada en /var/www/inventario_pwa. Ejecuta antes desplegar-pwa.sh." >&2
	exit 1
fi
for f in "$CONF" "$CABECERAS" "$ENLACE"; do
	if [ -e "$f" ] || [ -L "$f" ]; then
		echo "✖ Ya existe $f. No se sobrescribe; revísalo a mano." >&2
		exit 1
	fi
done

# Comprueba la configuración; si falla, desactiva el sitio para dejar Nginx como estaba.
comprobar_y_recargar() {
	if ! nginx -t; then
		rm -f "$ENLACE"
		echo "✖ nginx -t ha fallado. Sitio desactivado; Nginx NO se ha recargado." >&2
		echo "  Quedan para revisar: $CONF y $CABECERAS" >&2
		exit 1
	fi
	systemctl reload nginx
}

echo "▸ Copiando cabeceras de seguridad"
cp "$AQUI/inventario-security-headers.inc" "$CABECERAS"

if [ ! -f "$CERT" ]; then
	echo "▸ Sitio provisional solo HTTP para emitir el certificado"
	cat > "$CONF" <<PROVISIONAL
server {
    listen 80;
    listen [::]:80;
    server_name $DOMINIO;
    include /etc/nginx/snippets/letsencrypt.conf;
    root /var/www/inventario_pwa;
}
PROVISIONAL
	ln -s "$CONF" "$ENLACE"
	comprobar_y_recargar

	echo "▸ Pidiendo el certificado a Let's Encrypt (mismo método que miclase)"
	certbot certonly --nginx -d "$DOMINIO"
fi

echo "▸ Instalando el bloque definitivo"
cp "$AQUI/$DOMINIO.conf" "$CONF"
[ -L "$ENLACE" ] || ln -s "$CONF" "$ENLACE"
comprobar_y_recargar

echo "✔ $DOMINIO activado. Prueba: https://$DOMINIO/healthz"
