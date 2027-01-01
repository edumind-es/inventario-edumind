# Inventario EDUmind

[![Inventario EDUmind. ¿Quién tiene el portátil? Míralo aquí.](docs/capturas/portada.jpg)](https://inventario.edumind.es)

Lleva el inventario de tabletas, portátiles y pizarras del centro, y presta los equipos con un documento firmado.
Es gratis, no usa cuentas en la nube y los datos se quedan en tu ordenador.

**[Abrir Inventario](https://inventario.edumind.es)** · [Tus datos](#dónde-están-los-datos) · [Escribir a Luis](mailto:contacto@edumind.es)

## Presta un portátil y que quede firmado

![Un docente busca el portátil POR-0002, pone la fecha de devolución y firma en la pantalla](docs/capturas/cesion-con-firma.gif)

Busca el equipo por su código, pon la fecha de devolución y firma con el dedo. El equipo pasa a «Prestado».
En la imagen va acelerado.

## Así es por dentro

| | |
|---|---|
| [![Lista de equipos con código, categoría, número de serie y estado](docs/capturas/equipos.png)](docs/capturas/equipos.png)<br>**Todo en una lista**<br>Busca y filtra por estado, tipo o persona. | [![Ficha del portátil POR-0002 con sus datos y su código QR](docs/capturas/ficha.png)](docs/capturas/ficha.png)<br>**Una ficha por equipo**<br>Con su código QR, para encontrarlo con la cámara. |
| [![Formulario de equipo nuevo con los botones Escanear y Desde foto](docs/capturas/alta.png)](docs/capturas/alta.png)<br>**Da de alta sin copiar números**<br>Escanea la pegatina o pega su texto. | [![Documento de cesión con los datos del equipo, los compromisos y la firma](docs/capturas/documento.png)](docs/capturas/documento.png)<br>**El documento de cesión**<br>Se firma en pantalla o en papel. |
| [![Cinco aulas con su responsable y sus equipos](docs/capturas/aulas.png)](docs/capturas/aulas.png)<br>**Aulas y responsables**<br>Qué hay en cada sitio y quién responde. | [![Pantalla de copia de seguridad con los botones para descargar y restaurar](docs/capturas/copia.png)](docs/capturas/copia.png)<br>**Copia de seguridad**<br>Un archivo con todo, para guardar fuera. |

Los nombres y los datos de las capturas son inventados.

## Qué más hace

- **Da a cada docente su acceso,** con contraseña o con una tarjeta QR. Solo ve sus propias cesiones.
- **Registra la devolución** con su documento y el estado en que vuelve el equipo.
- **Funciona sin conexión** después de haberla abierto una vez con internet.
- **Tiene una edición para ordenador,** que se descarga. Añade etiquetas en PDF, carga del profesorado desde una hoja de cálculo y acceso desde otros aparatos por la wifi del centro.

## Antes de usarlo en el centro

**Elige bien el ordenador.** En la edición web, el inventario vive en un solo navegador de un solo ordenador. Si la abres en otro, aparece vacía. Si varias personas tienen que consultarlo desde su aparato, usa la edición para ordenador.

**Haz una copia cada semana.** Si se borran los datos del navegador, la copia es la única forma de recuperarlos.

Empieza con un armario o un carro. Cinco equipos bastan para saber si te sirve.

## Dónde están los datos

- **En la edición web**, dentro del navegador en el que la abres.
- **En la edición para ordenador**, en un archivo de ese ordenador.
- **Las copias**, donde tú las guardes.

La app no envía nada a ningún servidor.

El riesgo está en el propio ordenador. El inventario guarda nombres, firmas y qué equipo tiene cada persona, y la copia lo lleva todo. Protege el ordenador con contraseña y no dejes la copia en una carpeta abierta.

El centro es responsable de esos datos. El detalle está en [Privacidad](PRIVACIDAD.md).

## ¿Qué necesitas?

| Tu caso | Ve aquí |
|---|---|
| Quiero probarlo ahora | [Abre Inventario](https://inventario.edumind.es) y crea un centro de prueba |
| No puedo instalar programas | Usa la [edición web](https://inventario.edumind.es) |
| Lo consultará más de una persona | [Descarga la edición para ordenador](https://github.com/edumind-es/inventario-edumind/releases/latest) |
| Algo falla o no se entiende | [Cuéntalo aquí](https://github.com/edumind-es/inventario-edumind/issues), sin nombres ni números de serie |

## ¿Puedo usarla en mi clase?

Sí. Es gratis y no tienes que pedir permiso. Úsala con tu alumnado y compártela con tu claustro y con quien quieras.

**¿Puedo adaptarla?** También. Si publicas tu versión, mantén la misma licencia libre y cita el original.

**¿Y el logo de EDUmind?** Déjalo tal cual. Puedes usar la app y compartirla gratis con su nombre y su logo, sin pedir permiso ni deber nada. Si la modificas y publicas tu versión, ponle [otro nombre y otro logo](TRADEMARKS.md), para que se sepa que es tuya. Si quieres vender algo con la marca EDUmind, escríbeme antes.

Inventario EDUmind es un proyecto personal, no un producto oficial de ninguna administración.

**EDUmind® · Luis Vilela Acuña**

<sub>[Software libre](LICENSE): AGPL-3.0 o posterior, o EUPL-1.2, a tu elección. EDUmind® es marca registrada; puedes compartir gratis la app original con su nombre y su logo.</sub>

<details>
<summary><b>Para quien programa</b></summary>

Versión publicada para ordenador: 0.2.4 · [Cambios](CHANGELOG.md) · [Decisiones](DECISIONES.md) · [Privacidad](PRIVACIDAD.md) · [Material de terceros](CREDITS.md)

SvelteKit y Svelte 5, con dos ediciones del mismo código: la web, estática y con los datos en IndexedDB (`npm run build:pwa`), y la de ordenador, con Node y SQLite (`npm run build`). El detalle está en [`app/README.md`](app/README.md).

### Descargar e instalar la edición para ordenador

Las descargas están en la sección **[Releases](https://github.com/edumind-es/inventario-edumind/releases)** (instaladores y ZIP para
Windows, macOS y Linux, incluido ARM / Raspberry Pi).

También puedes ver la **página de descargas** con instrucciones e integridad SHA-256 en
[`web/`](web/) (publicable con GitHub Pages).

Instalación resumida:

| Sistema | Cómo |
|---|---|
| **macOS** | Descomprime el ZIP y arrastra `Inventario EDUmind.app` a Aplicaciones. La 1ª vez: clic derecho → «Abrir». |
| **Windows** | Descomprime el ZIP **completo** («Extraer todo») y haz doble clic en `Iniciar Inventario.vbs`. No hay instalador (`Setup.exe`). |
| **Linux / Abalar** | `sudo dpkg -i inventario-edumind_*.deb`, o descomprime el ZIP y ejecuta `iniciar-inventario.sh`. |
| **iOS / Android** | No descargan nada: se conectan por navegador al ordenador del centro (modo red) y «Añadir a pantalla de inicio». |

**Verifica la integridad** con los códigos SHA-256 publicados en cada Release
(`SHA256SUMS.txt`) antes de instalar. No se publican firmas GPG. La release 0.2.4 no incluye
`.dmg` (se compila en un Mac; en macOS se usa el ZIP).

> **Incidencia de los paquetes 0.2.0/0.2.1, corregida en 0.2.2:** les faltaban los módulos
> `qrcode`, `pdf-lib` y `papaparse` en `node_modules/`, y por eso la ficha de cada equipo, el
> préstamo, las etiquetas y actas en PDF, la importación CSV y la pantalla *Sistema* (modo
> red) devolvían un error 500. Actualiza sustituyendo la carpeta de la app: los datos se
> conservan.

### Primer arranque

Al abrirlo por primera vez pide crear la **cuenta de administración** y el nombre del centro.
A partir de ahí los datos se guardan en ese equipo y **no se pierden al actualizar**. Empieza
en modo local; para usarlo desde móviles/tablets, entra como administrador y activa el **modo
red** en *Sistema*.

**¿Contraseña olvidada?** En el ordenador donde está instalada la app, pulsa «He olvidado la
contraseña» en la pantalla de acceso: la app deja un código en el fichero `recuperacion.txt`
de su carpeta de datos y con él fijas una contraseña nueva. Desde otros equipos de la red ese
enlace no aparece.

### Privacidad

Sin analítica ni telemetría. En la **edición con servidor**, los datos se quedan en el
ordenador donde se instala y, en modo red, viajan solo por la red del centro. En la
**edición web** (`inventario.edumind.es`), el inventario se guarda en el navegador y no se
envía a ningún servidor, pero la página se descarga de internet y el servidor web registra las
visitas. Qué guarda la app, dónde, cuánto tiempo y qué exporta: [PRIVACIDAD.md](PRIVACIDAD.md).

### Hecho con IA

Este recurso se ha desarrollado con vibe coding con asistencia de IA (Claude Code y ChatGPT).
Lo que ha comprobado el autor:

- La web de descargas se ha revisado con axe-core (Playwright/Chromium): sin violaciones de
  contraste ni de landmarks, sin desbordamiento horizontal a 375 px.
- Los SHA-256 de los cinco ZIP publicados coinciden con `web/SHA256SUMS.txt`
  (`sha256sum -c`).
- Las licencias del material de terceros se han revisado una a una (ver [CREDITS.md](CREDITS.md)).
- Los textos de la web y del README se han contrastado con lo que hacen realmente los
  paquetes publicados (evaluación VCER del 2026-09-25): se retiraron las afirmaciones
  falsas (`Setup.exe`, firma GPG) y se documenta la incidencia de los módulos que faltan.
- No hay pruebas automáticas ni CI en este repositorio: solo contiene HTML estático y
  documentación. La aplicación no se ha probado de forma automatizada.

Política de IA de EDUmind: https://edumind.es/es/legal/ia

### Cómo modificarlo

Este repositorio contiene el **código fuente de la aplicación** (`app/`), la **web de
descargas** (`web/`) y la **documentación**; la aplicación se distribuye compilada en los
paquetes de Releases.

- **Web de descargas:** `web/index.html` y `web/descargas.html` son HTML autocontenidos
  (CSS y JS en línea, sin dependencias). Para una versión nueva hay que actualizar a mano
  `web/version.json`, `web/installers.json`, `web/SHA256SUMS.txt`, la tabla y el objeto
  `DL` de `index.html`, la tabla de `descargas.html`, el `BASE` de los enlaces
  (`releases/download/vX.Y.Z/`) y este README. Se puede probar en local con
  `python3 -m http.server -d web`.
- **Aplicación (SvelteKit + Node 22):** el fuente está en [`app/`](app/) (ver
  [`app/README.md`](app/README.md) para desarrollo, compilación y empaquetado). Los
  paquetes llevan el servidor compilado en `build/`, los lanzadores en `scripts/`
  (`server.mjs`, `run.mjs`, `paths.mjs`, `admin.mjs`, con comentarios en español) y Node en
  `runtime/`. Se arranca con `runtime/bin/node --experimental-sqlite scripts/server.mjs`
  (`EDUMIND_MODE=local|red`, `PORT`, `EDUMIND_DB_PATH` para usar otra base de datos).
- **Servicios opcionales:** no hay ninguno; la app no llama a internet.
- **Documentos:** `DECISIONES.md` (por qué es como es), `CHANGELOG.md` (qué cambió),
  `PRIVACIDAD.md`, `CREDITS.md`.

> **Nota sobre el código fuente:** conforme al Art. 13 de la AGPL-3.0, el código fuente
> completo está publicado en [`app/`](app/). El de los paquetes 0.2.0/0.2.1 no se conservó;
> `app/` es una reconstrucción equivalente a partir de ellos (DECISIONES.md, D13).

</details>
