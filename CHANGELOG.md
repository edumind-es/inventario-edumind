# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es/1.1.0/). Las versiones
se refieren a los paquetes publicados en GitHub Releases.

## [Sin publicar] — edición web: buscador y cesiones devueltas (2027-01-01)
- PWA: el texto del buscador de *Equipos* ya no va en la dirección de la página, así que no
  queda en el historial ni puede llegar al servidor al recargar. Se guarda en memoria: se
  conserva al volver atrás desde una ficha y se olvida al recargar o al salir. Estado,
  categoría y asignación siguen en la dirección. Lo mismo con el código no encontrado en
  *Escanear* que se propone en *Nuevo equipo*. Una dirección antigua con `?q=` o `?code=`
  funciona y se limpia al abrirla.
- PWA: administración puede borrar una cesión **ya devuelta**, con sus firmas o fotos, desde su
  documento y con confirmación. Las cesiones en curso no se pueden borrar. *Cesión de equipos*
  muestra a administración la lista «Cesiones devueltas», también las de equipos eliminados.
  Ver DECISIONES.md, D18.
- `PRIVACIDAD.md` enumera los enlaces externos de la web de descargas.

## [Sin publicar] — privacidad de la edición web (2027-01-01)
- `PRIVACIDAD.md` describe la edición web (`inventario.edumind.es`): qué guarda el
  navegador, que el acceso no cifra los datos, qué llevan las copias y los documentos, qué
  queda al borrar, con qué se comunica y qué registra el servidor web. Los apartados que ya
  existían indican que son de la edición con servidor. No cambia la aplicación.

## [Sin publicar] — restaurar una copia sin sesión y descargas sin JavaScript (2026-12-30)
- PWA: la pantalla de acceso ofrece «Restaurar una copia» para cuando se ha perdido la
  contraseña de administración (antes la restauración solo estaba en *Ajustes*, que exige
  estar dentro). Pide el archivo de copia, avisa de que sustituye los datos de este
  navegador y obliga a crear una contraseña nueva de administración antes de entrar. Datos
  y contraseña se guardan en una sola operación: cancelar no cambia nada. Usa la misma
  restauración que *Ajustes*. Ver DECISIONES.md, D16.
- Web de descargas (`index.html` y `descargas.html`): los enlaces de la tabla llevan escrita
  en el HTML la dirección de la release 0.2.4 de GitHub. Antes la ponía un script y, sin
  JavaScript, el enlace apuntaba a un fichero de la carpeta publicada: un ZIP antiguo con el
  mismo nombre y otro SHA-256, o un `.deb` inexistente.

## [Sin publicar] — edición PWA sin servidor, fase 1 (2026-12-01)
Segunda edición de la app para equipos donde no se puede instalar nada (Abalar): web
estática instalable que funciona sin conexión, con los datos en el navegador (DECISIONES.md, D15).
- `npm run build:pwa` genera `app/build-pwa/` (unos 2 MB); `npm run dev:pwa` para desarrollo.
- Incluye: panel, equipos (alta, edición, baja, búsqueda y filtros), categorías, nombre del
  centro, escaneo por cámara, lector USB o código manual, escaneo del nº de serie y código QR
  de cada equipo (mismo formato que la edición con servidor).
- Copia de seguridad: descarga y restauración de todo el inventario en un archivo JSON.
- Sin préstamos, actas, etiquetas PDF, importación CSV ni usuarios: llegan en fases posteriores.
- La edición con servidor no cambia de comportamiento. `manifest.webmanifest` pasa a usar
  rutas relativas para servir a las dos ediciones.
- Dependencia de desarrollo nueva: `@sveltejs/adapter-static`.
- Publicada en `https://inventario.edumind.es` (`app/packaging/pwa/`: bloque de Nginx,
  cabeceras, `desplegar-pwa.sh` y `activar-nginx.sh`).
- Escáner del nº de serie (las dos ediciones): cámara a 1920×1080 con lectura exhaustiva
  para QR y DataMatrix pequeños, botón «Desde foto» y separación de los datos que un mismo
  código trae juntos (serie, referencia, URL), destacando los que parecen número de serie.

## [Sin publicar] — PWA: cesión y devolución con documento firmado (2026-12-04)
Ver DECISIONES.md, D18.
- Desde la ficha de un equipo disponible se genera el *documento de cesión* (docente: a su
  nombre; administración: a nombre de cualquiera). Queda *pendiente de firma*.
- La cesión se **abre** solo al firmar en pantalla (dedo, lápiz o ratón) o al guardar la foto
  del documento impreso y firmado; entonces el equipo pasa a *Prestado*.
- La devolución se **cierra** igual, con su propio documento y el estado en que se devuelve.
- Portal de cesión: «Tus cesiones»; administración ve todas las que están en curso. La ficha
  del equipo muestra quién lo tiene y, para administración, el historial.
- Cada docente solo ve y firma sus cesiones. Un equipo prestado no se puede eliminar.
- IndexedDB v4 (almacén `loans`). Copia de seguridad en formato 4, con firmas y fotos;
  sigue leyendo los formatos 1 a 3.

## [Sin publicar] — PWA: aulas, asignaciones y texto de la etiqueta (2026-12-03)
Ver DECISIONES.md, D17.
- Pantalla *Aulas*: espacios del centro con su responsable y en calidad de qué responde.
- Equipos: campo «Asignado a» (una persona o un aula), columna y filtro en el listado.
- Portal de cesión: cada docente ve los equipos a su nombre y los de sus aulas.
- Formulario de equipo (las dos ediciones): recuadro «Texto de la etiqueta» que rellena nº
  de serie, marca, modelo y referencia a partir de líneas como «SN# 5CD2280NB4», «ProdID
  6Q8B3ES#ABE», «HP EliteBook 650 G9». Pensado para grabados que la cámara no lee como código.
- La copia de seguridad incluye las aulas (formato 3) y sigue leyendo los formatos 1 y 2.

## [Sin publicar] — PWA: acceso por perfil (2026-12-02)
Dos portales en el mismo dispositivo: *Cesión de equipos* y *Administración* (DECISIONES.md, D16).
- Alta inicial de la cuenta de administración. Los equipos ya dados de alta se conservan.
- Entrada con tarjeta QR (cámara o lector USB) o con usuario y contraseña; el perfil decide
  el menú. Un docente solo ve cesión, escáner y la ficha de consulta de un equipo.
- Pantalla *Usuarios*: alta de docentes, contraseña, perfil, activar o desactivar y tarjeta
  QR imprimible. Contraseñas y tarjetas se guardan solo como resumen cifrado.
- Botón *Salir* y cierre automático tras 10 minutos sin uso.
- La copia de seguridad incluye los usuarios (formato 2) y sigue leyendo copias de formato 1.
- Pendiente: aulas y asignaciones, y cesión/devolución con documento firmado.

## [0.2.4] — 2026-12-01
- Formulario de equipo (alta y edición): botón «Escanear» junto al campo *Nº de serie*. Abre
  la cámara, lee los códigos de barras de la pegatina del fabricante y lista los que
  encuentra; al pulsar uno se copia al campo. Se ignora la etiqueta QR propia del
  inventario. No se guarda nada hasta pulsar «Guardar» y el campo sigue editable a mano.
- La cámara necesita `localhost` o HTTPS (modo red), igual que la pantalla *Escanear*.
- Sin cambios de esquema: se actualiza sustituyendo la carpeta de la app.

## [0.2.3] — 2026-11-03
- Pantalla de acceso: muestra el nombre del centro y el correo de administración
  parcialmente oculto (`l…a@live.com`) para saber con qué cuenta entrar.
- Nuevo «He olvidado la contraseña» → `/recuperar`, visible solo desde el ordenador donde
  corre la aplicación (127.0.0.1). Escribe un código de un solo uso en `recuperacion.txt`
  dentro de la carpeta de datos; con él se elige la cuenta de administración y se fija una
  contraseña nueva. Caduca a los 10 minutos, se anula tras 5 fallos y se borra al usarse.
  Sustituye al terminal (`scripts/admin.mjs`) en el caso habitual; el script sigue existiendo.

## [0.2.2] — 2026-11-03
Primera versión compilada desde el fuente reconstruido en `app/` (DECISIONES.md, D13).
- **Corregido:** error 500 en ficha de equipo, préstamo y devolución, etiquetas PDF, actas
  PDF, importación CSV y pantalla *Sistema* (modo red). Los paquetes 0.2.0/0.2.1 no
  incluían `qrcode`, `pdf-lib` ni `papaparse`; el nuevo empaquetado los comprueba.
- Paquetes: 5 ZIP (Windows, macOS ×2, Linux ×2) con Node v22.23.1 y 2 `.deb` (amd64,
  arm64) con versión real 0.2.2. Sin `.dmg` en esta release (se genera en un Mac).
- Sin cambios funcionales ni de esquema respecto a 0.2.1: se actualiza sustituyendo la
  carpeta de la app y los datos se conservan.

## [Sin publicar] — código fuente de la aplicación (2026-11-03)
- Nuevo directorio `app/` con el proyecto SvelteKit completo, reconstruido a partir de los
  paquetes 0.2.x (ver DECISIONES.md, D13): servidor, pantallas, estilos, estáticos, scripts
  de arranque y lanzadores de Windows, macOS y Linux (`app/packaging/`).
- `app/scripts/package.mjs`: empaquetado reproducible (descarga Node verificado, `npm ci
  --omit=dev`, ZIP por sistema, `.deb` opcional, `SHA256SUMS.txt`). Falla si faltan
  `qrcode`, `pdf-lib`, `papaparse` o `selfsigned`, la causa del error 500 de 0.2.x.
- Pendiente para 0.2.2: compilar y publicar los paquetes desde este fuente.

## [Sin publicar] — web de descargas y documentación (2026-09-26)
Sin cambios en los paquetes de la aplicación (siguen siendo los de 0.2.1).
- Web de descargas: instrucción correcta para Windows (no existe `Setup.exe`: se extrae el
  ZIP y se abre `Iniciar Inventario.vbs`); nota sobre los `.dmg`/`.deb` con nombre 0.2.0;
  contraste de los hashes ≥ 4,5:1; tabla desplazable en pantallas de 375 px; landmark
  `<main>`; autoría de Luis Vilela Acuña y doble licencia en el pie; enlaces a créditos,
  repositorio y política de IA.
- `NOTICE`: retirada la afirmación sobre firma GPG (no se publican firmas) y el marcador de
  registro Safe Creative pendiente; versión ya no fijada a 0.2.0.
- Doble licencia AGPL-3.0-or-later OR EUPL-1.2 (`LICENSE`, `LICENSE-AGPL-3.0-or-later.txt`,
  `LICENSE-EUPL-1.2.txt`); `COPYRIGHT` y `AUTHORS` coherentes (sin «All rights reserved»
  ni plantillas sin rellenar).
- Nuevos `CREDITS.md` (Node, Svelte, SvelteKit, Tailwind, ZXing, pdf-lib, qrcode, papaparse,
  node-forge, selfsigned), `DECISIONES.md`, `PRIVACIDAD.md` y este `CHANGELOG.md`.
- README: sección «Hecho con IA», «Cómo modificarlo» y aviso de la incidencia conocida de
  los paquetes 0.2.x (faltan `qrcode`, `pdf-lib` y `papaparse` en `node_modules/`).

## [0.2.1] — 2026-09-11
Solo cambia el paquete de Windows.
- `Iniciar Inventario.vbs` comprueba que existe `runtime\node.exe` y, si se ejecutó dentro
  del ZIP sin extraer (error `80070002`), explica en español que hay que extraerlo.
- `LEEME.txt` abre con ese aviso y explica qué hacer si salta SmartScreen.
- Los `.dmg` y `.deb` son las compilaciones de 0.2.0 y conservan su nombre.

## [0.2.0] — 2026-07-13
Primera versión pública: inventario local-first (equipos, categorías, códigos automáticos,
estado, ubicación), préstamos con acta PDF, etiquetas QR imprimibles (APLI), escaneo por
cámara o lector USB, usuarios con roles e importación CSV, modo red opcional por la WiFi
del centro. Paquetes para Windows, macOS (Intel y Apple Silicon) y Linux (x64 y ARM,
incluido Abalar), con Node 22 incluido.
