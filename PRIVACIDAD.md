# Privacidad — Inventario EDUmind

Resumen verificable de qué datos maneja cada edición de la aplicación y la web de
descargas, dónde se guardan y con quién se comunican. EDUmind no recibe los datos del
inventario en ninguna de las dos ediciones.

- **Edición con servidor** (los paquetes 0.2.x que se instalan en un ordenador): los
  apartados siguientes, hasta «Con qué se comunica».
- **Edición web** (la que se abre en https://inventario.edumind.es): tiene su propio
  apartado, [Edición web](#edición-web-inventarioedumindes), porque guarda los datos en
  otro sitio y el servidor web sí registra las visitas.

## Qué guarda la edición con servidor y dónde

Todo se guarda en un único fichero SQLite, `inventario.db`, en el ordenador donde se
ejecuta la app (el «servidor» del centro), fuera de la carpeta del programa:

| Sistema | Carpeta de datos |
|---|---|
| Linux / Abalar | `~/.local/share/inventario-edumind/` |
| Windows | `%APPDATA%\InventarioEDUmind\` |
| macOS | `~/Library/Application Support/InventarioEDUmind/` |

En esa misma carpeta pueden existir, además, el certificado autofirmado del modo red
(`cert/`), el registro `server.log`, `mode.txt`, `url.txt` y, solo mientras dura una
recuperación de contraseña (10 minutos como máximo), `recuperacion.txt` con un código de
un solo uso; ninguno contiene datos personales.

| Datos | Quién los introduce | Tabla |
|---|---|---|
| Nombre del centro, nombre, correo y contraseña de la persona administradora (scrypt + sal) | configuración inicial | `users`, `settings` |
| Usuarios: nombre, identificador/DNI, correo, rol, contraseña opcional, permisos de préstamo | administración, o importación CSV | `users` |
| Préstamos: persona prestataria (o nombre libre), quién lo registra, fechas, notas | gestores | `loans` |
| Equipos, categorías, ubicaciones, estado | gestores | tablas de inventario |
| Logo del centro (imagen ≤ 700 KB) | administración | `settings` |
| Sesiones: token aleatorio, 30 días | automático al entrar | `sessions` |

En el **navegador**, con esta edición, solo queda la cookie de sesión `edumind_session` (HttpOnly, SameSite=Lax,
`Secure` en modo red). No se usa `localStorage` ni `IndexedDB` para datos del inventario.

## Cuánto tiempo (edición con servidor)

Los datos permanecen hasta que el centro los borra desde la app o elimina la carpeta de
datos. Las sesiones caducan a los 30 días. Las copias de seguridad que descargue la
persona administradora quedan bajo su custodia.

## Qué sale del programa (edición con servidor, solo a petición de la persona usuaria)

- **Copia de seguridad** (solo admin): la base de datos completa, como fichero `.db`.
- **Acta de préstamo/devolución** (PDF): nombre y DNI de la persona responsable, equipo,
  fechas y la cláusula RGPD que configure el centro.
- **Etiquetas QR** (PDF): solo código de equipo y categoría; sin datos personales.

## Con qué se comunica (edición con servidor)

- **Modo local (por defecto):** escucha solo en `127.0.0.1:4600` por HTTP. Nada sale del
  ordenador.
- **Modo red:** escucha en la red local por HTTPS con certificado autofirmado. Los datos
  viajan únicamente por la WiFi del centro entre los dispositivos y el ordenador servidor.
- No hay ninguna conexión a internet, ni analítica, ni telemetría, ni actualizaciones
  automáticas.

## Edición web (inventario.edumind.es)

Comprobado el 2027-01-01 en el código, en la configuración del servidor y con un recorrido
en Chromium con datos inventados.

### Qué guarda y dónde

Todo se guarda en el navegador y el dispositivo donde se usa. No hay cuentas en línea ni
sincronización: otro navegador u otro dispositivo empieza vacío.

| Dónde | Qué contiene |
|---|---|
| IndexedDB, base `inventario-edumind` | **Ajustes:** nombre del centro y fecha de la última copia |
| | **Usuarios:** nombre, usuario, perfil, si está activo, fecha de alta y resúmenes de la contraseña (PBKDF2-SHA256 con sal) y de la tarjeta QR (SHA-256); ni la contraseña ni el código de la tarjeta se guardan tal cual |
| | **Equipos, categorías y aulas:** sus datos y notas, a quién está asignado cada equipo, quién responde de cada aula y en calidad de qué |
| | **Cesiones:** nombre de quien recibe el equipo, equipo y nº de serie, fechas, observaciones, estado de devolución, quién lo registró y la **imagen de la firma** o la **foto del documento firmado** |
| `sessionStorage` (una por pestaña) | Número interno de la persona identificada y portal elegido, hasta que sale o cierra la pestaña; además, posiciones de pantalla, sin datos del inventario |
| Caché del navegador | Los ficheros de la propia aplicación, para que funcione sin conexión; ningún dato del inventario |

No usa cookies ni `localStorage`. El historial del navegador puede conservar las direcciones
visitadas: llevan la pantalla, números internos (de un equipo, una cesión, una persona o un
aula) y los filtros elegidos, pero no nombres ni lo que se escriba en la aplicación. El texto
del buscador de *Equipos* y los códigos que se teclean en *Escanear* quedan solo en memoria:
se olvidan al recargar, al salir o al cerrar la pestaña.

Hasta el cambio del 2027-01-01 ese texto sí formaba parte de la dirección. Las direcciones
antiguas que queden en el historial o en los marcadores lo conservan hasta que se borren ahí.

La cámara solo se enciende al pulsar su botón. La imagen se analiza en el propio dispositivo
y no se guarda, salvo la foto del documento firmado, que se reduce antes de guardarla.

### El acceso no cifra los datos

La contraseña y la tarjeta deciden qué pantallas ve cada persona, y la sesión se cierra a los
10 minutos sin uso. Pero **los datos no están cifrados**: quien pueda usar ese navegador y
tenga conocimientos técnicos puede leerlos sin contraseña, incluidos nombres y firmas. La
protección real es la del dispositivo: bloqueo de pantalla, cuenta de usuario propia y, si lo
permite, cifrado del disco.

### Copias de seguridad y documentos

- **Copia de seguridad** (solo administración): un archivo `.json` **sin cifrar** con todo lo
  que hay en IndexedDB, también los nombres, las firmas, las fotos de documentos y los
  resúmenes de contraseñas y tarjetas. Cualquiera que lo abra puede leerlo.
- **Quien tenga ese archivo puede entrar como administración en esos datos:** la pantalla de
  acceso permite restaurarlo y poner una contraseña nueva, sin conocer la anterior. Al
  hacerlo se sustituyen los datos que hubiera en ese navegador.
- **Documento de cesión o devolución** (al imprimirlo o guardarlo como PDF): nombre del
  centro y de la persona, equipo, nº de serie, fechas, observaciones, estado en que se
  devuelve y la firma, si se hizo en pantalla. No pide DNI.
- **Tarjeta de acceso** (al imprimirla): nombre, perfil y un código QR que basta para entrar
  como esa persona.

Los archivos descargados y los papeles quedan fuera de la aplicación, bajo la custodia del
centro. Conviene guardar las copias en un lugar protegido, no enviarlas por canales abiertos
y borrar las que ya no hagan falta.

### Qué se borra y qué queda

- Nada caduca: los datos siguen ahí hasta que alguien los borra o los borra el navegador (la
  aplicación le pide que no lo haga por falta de espacio, pero puede negarse).
- **Eliminar a una persona** quita su usuario y sus asignaciones, pero **sus cesiones se
  conservan** con su nombre y su firma o foto. Eliminar un equipo conserva también sus
  cesiones ya cerradas.
- Una solicitud sin firmar se puede anular y desaparece. **Una cesión en curso** (firmada y
  sin devolver) **no se puede borrar.**
- **Una cesión ya devuelta** la puede borrar administración, una a una, desde su documento (en
  *Cesión de equipos*, «Cesiones devueltas», o en el historial del equipo). Desaparecen de
  IndexedDB el nombre, las firmas o fotos de la entrega y de la devolución, las fechas y las
  observaciones; el equipo no cambia. No se puede deshacer, y si se restaura una copia
  anterior, la cesión vuelve.
- **Para borrarlo todo** hay que eliminar los datos del sitio `inventario.edumind.es` en los
  ajustes del navegador. Se van el inventario, los usuarios, las firmas y la caché, y no se
  puede deshacer. Cerrar la sesión no borra nada.
- Nada de esto borra las copias descargadas, los documentos impresos o guardados en PDF ni
  las fotos que el dispositivo haya dejado en su galería.

### Con qué se comunica

El navegador descarga la aplicación y, después, consulta si hay una versión nueva. En el
recorrido de prueba (alta, usuarios, tarjeta, cesión firmada, devolución con foto, copia,
restauración y borrado) todas las peticiones fueron para pedir ficheros de la propia
aplicación: ninguna llevó datos del inventario y ninguna fue a otro dominio. No hay analítica
ni telemetría en la aplicación.

- **Si se recarga una página cuando la aplicación no está en la caché**, su dirección llega
  al servidor. No incluye lo que se haya buscado ni nombres. La excepción es una dirección
  guardada antes del cambio del 2027-01-01 con texto de búsqueda (`?q=…`) o un código
  (`?code=…`): la aplicación lo quita al abrirla, pero esa primera petición puede llevarlo.
- **Cloudflare:** la web se sirve a través de Cloudflare, que recibe la conexión y, por
  tanto, la dirección IP completa. También indica a los navegadores compatibles que le avisen
  de los fallos de conexión con el sitio (cabecera `NEL`, a `a.nel.cloudflare.com`).

### Qué registra el servidor web

Por cada petición que llega a `inventario.edumind.es` se anota: dirección IP recortada (sin el
último número en IPv4; solo el prefijo /48 en IPv6), fecha y hora, dirección pedida, página de
procedencia, navegador y sistema que declara el dispositivo, resultado, tamaño y duración. Se
guarda en un registro propio del sitio y en otro común a las webs de EDUmind.

El registro de errores es aparte y, si hay un fallo, puede incluir la dirección IP completa.

Los registros rotan a diario y se conservan 14 rotaciones: unas dos semanas, o algo más si hay
días sin visitas.

Esto vale para `inventario.edumind.es`. Si otra entidad publica la edición web en su servidor,
los registros dependen de ese servidor.

## Web de descargas (edumind.es / GitHub)

Página estática sin cookies ni analítica. Las descargas enlazan a GitHub Releases. Los demás
enlaces externos son el repositorio en GitHub, la política de privacidad general de EDUmind
(https://edumind.es/es/legal/privacidad) y su política de IA (https://edumind.es/es/legal/ia).
Al pulsar un enlace a GitHub se aplican las condiciones de ese servicio.

## Responsabilidad

El centro que instala la app es responsable del tratamiento de los datos que introduce
(RGPD (UE) 2016/679 y LOPDGDD 3/2018). Recomendaciones: activar el modo red solo cuando
haga falta, usar contraseñas distintas por persona, revisar la cláusula RGPD por defecto
de las actas antes de imprimirlas y guardar las copias de seguridad en un lugar protegido.
