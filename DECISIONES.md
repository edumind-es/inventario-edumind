# Registro de decisiones — Inventario EDUmind

> Redactado a posteriori el 2026-09-26, a partir del código distribuido, las notas de
> release y los comentarios de `scripts/*.mjs`. Recoge cómo funciona hoy el recurso y por
> qué se hizo así. Las decisiones nuevas se añaden al final con su fecha.

## D1. Local-first: los datos viven en el ordenador del centro
La base de datos es un fichero SQLite (`inventario.db`) en la zona de datos del sistema
(`~/.local/share/inventario-edumind`, `%APPDATA%\InventarioEDUmind` o
`~/Library/Application Support/InventarioEDUmind`). **Por qué:** los inventarios llevan
nombres, correos y DNI del profesorado y del alumnado prestatario; guardarlos fuera del
centro obligaría a tratamientos y encargados que un colegio no necesita. EDUmind no
recibe ningún dato. Los datos van fuera de la carpeta de la app para que no se pierdan al
actualizar (basta sustituir la carpeta).

## D2. Sin cuentas en la nube, sin tiendas de apps, sin analítica
No hay registro online ni telemetría. Los móviles y tablets usan el navegador y «Añadir a
pantalla de inicio». **Por qué:** evitar dependencias de terceros y cualquier salida de
datos; la app debe funcionar en centros con redes restrictivas y sin internet.

## D3. Dos modos: local (HTTP en 127.0.0.1) y red (HTTPS en la WiFi del centro)
Arranca en modo local, que funciona siempre. El modo red lo activa el administrador desde
*Sistema* y sirve por HTTPS con un certificado autofirmado generado con `selfsigned`.
**Por qué:** el navegador solo da acceso a la cámara (escaneo de QR) en contexto seguro,
y un certificado autofirmado es lo único viable sin dominio ni internet. El certificado se
regenera si cambia la IP del servidor.

## D4. Node.js empaquetado en `runtime/`
Cada paquete lleva su propio Node 22 y se abre con doble clic (`Iniciar Inventario.vbs`,
`iniciar-inventario.sh`, app de macOS). **Por qué:** «se descarga, se descomprime y se
abre», sin instalar nada ni pedir permisos de administrador; en Abalar solo se exige
glibc ≥ 2.28 (`comprobar-abalar.sh`).

## D5. Sesiones y roles
Cookie `edumind_session` HttpOnly, SameSite=Lax, 30 días, `Secure` solo en modo red;
contraseñas con scrypt y sal; roles consulta < gestor < admin; la copia de seguridad
(base de datos completa) exige rol admin. **Por qué:** el modo red expone el servidor a
toda la WiFi del centro, así que hace falta autenticación y permisos aunque sea local.
*Pendiente de revisar:* caducidad por inactividad de la sesión.

## D6. Etiquetas y actas
Etiquetas QR con el formato `EDUMIND1|CÓDIGO|CATEGORÍA` (sin datos personales) en
plantillas APLI 01274, 01287 y 01783; actas de préstamo/devolución en PDF con una
cláusula RGPD configurable por el centro. **Por qué:** los centros ya usan esas etiquetas
adhesivas, y el acta impresa es lo que firman las familias.

## D7. El service worker no cachea
Solo existe para permitir la instalación como PWA. **Por qué:** cachear provocaba ver datos
viejos del inventario.

## D8. Distribución por GitHub Releases con SHA-256, sin firma GPG
Los ZIP/`.deb`/`.dmg` no van al git (`.gitignore`); se publican como assets de la release
y la web de descargas muestra sus SHA-256. **Por qué:** los binarios pesan 35-49 MB y
cambian en cada versión. No hay firma GPG ni firma de código de Windows/macOS (de ahí
SmartScreen y el «clic derecho → Abrir»); se dice así en la web para no prometer lo que
no existe.

## D9. Windows se distribuye como ZIP con `Iniciar Inventario.vbs`, no como Setup.exe
Existe un `windows-installer-src/inventario.nsi` (NSIS) sin publicar. **Por qué:** un
instalador sin firmar no aporta nada frente al ZIP y añade avisos de SmartScreen. La
0.2.1 (2026-09-11) solo corrigió el arranque del `.vbs` dentro del ZIP sin extraer.

## D10. Los `.dmg` y `.deb` conservan el nombre 0.2.0 en la release 0.2.1
**Por qué:** su versión va escrita dentro del paquete (`dpkg-deb -f` la declara);
renombrarlos mentiría. Se vuelven a subir a cada release para que todos los enlaces de
la web funcionen.

## D11. El código fuente de la app vive en `app/` desde el 2026-11-03
Hasta esa fecha el repositorio solo contenía la web de descargas y la documentación, y el
fuente se entregaba bajo petición (Art. 13 AGPL). El fuente original no se conservó en
ningún repositorio ni en el servidor (ver D13), así que `app/` es una reconstrucción.

## D12. Doble licencia AGPL-3.0-or-later OR EUPL-1.2 (2026-09-26)
Se alinea con el resto de apps EDUmind: AGPL porque hay un componente servidor en red,
EUPL como alternativa europea con validez jurídica en las lenguas oficiales de la UE. La
marca EDUmind® queda fuera de la licencia (TRADEMARKS.md).

## D13. Reconstrucción del fuente a partir de los paquetes compilados (2026-11-03)
El proyecto SvelteKit original se compiló en un equipo ajeno al servidor y no se subió a
ningún repositorio: solo existían los ZIP/.deb/.dmg de 0.2.x. Tras buscar sin éxito en el
servidor, en GitHub (edumind-es y losmundosedufis), en las releases y en las transcripciones
de sesiones de Claude, se reconstruyó `app/` desde el build: la parte servidor
(`build/server/chunks`) es JavaScript legible y se pasó a TypeScript casi literal; las
pantallas Svelte se reescribieron a partir del HTML de la salida SSR y de la lógica del
cliente minificado. **Por qué:** sin fuente no se podían corregir los errores 500 de 0.2.x
ni evolucionar la app. **Qué se conserva:** rutas, esquema SQLite (`user_version` 1),
formato de QR `EDUMIND1|`, hash `scrypt$sal$hash`, cookie de sesión, zona de datos y los
scripts `server.mjs`/`run.mjs`/`admin.mjs`, por lo que una instalación 0.2.x se actualiza
sustituyendo la carpeta. **Lección:** `scripts/package.mjs` comprueba ahora que las
dependencias de producción están en `node_modules/` antes de cerrar cada paquete.

## D14. Recuperación de la contraseña de administración desde la app (2026-11-03)
Hasta 0.2.2 la única recuperación era `scripts/admin.mjs` por terminal. Ahora la pantalla
de acceso muestra el correo de administración parcialmente oculto y, solo cuando la
petición llega desde el propio ordenador servidor (127.0.0.1), ofrece «He olvidado la
contraseña»: la app escribe un código de un solo uso en `recuperacion.txt` dentro de la
carpeta de datos, y quien lo lea puede fijar una contraseña nueva. **Por qué:** la garantía
es la misma que la del terminal (acceso físico al equipo del centro, coherente con D1 y
D5) y desaparece la barrera técnica para un docente. Desde la WiFi del centro el enlace no
aparece y la ruta responde 403. El código se guarda hasheado (scrypt), caduca a los 10
minutos, se anula a los 5 intentos y se destruye al usarse; al restablecer se cierran las
sesiones abiertas de esa cuenta.

## D15. Edición PWA sin servidor, junto a la edición con servidor (2026-12-01)
Los equipos Abalar no dejan instalar ni ejecutar paquetes, así que se añade una segunda
edición de la misma app: web estática instalable que funciona sin conexión, con los datos
en IndexedDB del navegador (modelo de EDUmind MiClase). **Cómo:** `EDUMIND_TARGET=pwa`
cambia en `svelte.config.js` el adaptador (`adapter-static`), las rutas (`src/routes-pwa`)
y el service worker (`src/service-worker-pwa.ts`); `src/lib` (componentes, tipos, QR) se
comparte y `src/lib/local/` sustituye a `src/lib/server/`. **Por qué así:** una sola base
de código y las mismas pantallas, sin tocar la edición con servidor, que sigue siendo la
indicada cuando varios dispositivos comparten inventario. **Consecuencias asumidas:** el
inventario de la PWA es de un navegador en un equipo, sin usuarios ni roles; si se borran
los datos del navegador se pierde, por eso la copia de seguridad a archivo JSON forma
parte de la fase 1. IndexedDB nativo, sin Dexie: los datos son pocos y se evita una
dependencia. Fases siguientes: préstamos y actas, etiquetas PDF y CSV, sincronización.

## D16. Acceso por perfil en la PWA: dos portales en un dispositivo compartido (2026-12-02)
La PWA se usa en un único dispositivo del centro (tablet u ordenador) donde vive la base
de datos. La pantalla de inicio ofrece dos portales, *Cesión de equipos* y
*Administración*; cada persona se identifica con su tarjeta QR (cámara o lector USB) o
con usuario y contraseña, y su perfil (`admin` o `usuario`) decide el menú. **Cómo:**
almacén `users` (IndexedDB v2), contraseñas con PBKDF2-SHA256 y tarjetas con un secreto
aleatorio del que solo se guarda el SHA-256, todo con WebCrypto y sin dependencias. La
tarjeta solo se muestra al generarla; reimprimir es generar otra, que invalida la
anterior. Sesión por pestaña, con cierre a los 10 minutos sin uso. **Límite asumido:** es
control de acceso de aplicación, no cifrado de datos. Protege las claves y ordena quién
hace qué, pero quien tenga el dispositivo y conocimientos técnicos puede leer IndexedDB.
Siempre debe quedar una cuenta de administración activa (no se puede degradar, desactivar,
eliminar ni restaurar una copia sin ella). No hay recuperación de contraseña: si se
pierde la única de administración, la salida es restaurar una copia anterior.

**Añadido 2026-12-30: esa salida se alcanza desde la pantalla de acceso.** Antes la
restauración solo estaba en *Ajustes*, que exige estar dentro, así que la salida no se
podía usar. Ahora la pantalla de acceso ofrece «Restaurar una copia»: se elige el archivo,
se avisa de que sustituye los datos de este navegador y se pide una contraseña nueva para
una cuenta de administración de la copia. **No es una puerta trasera:** hace falta el
archivo; la contraseña nueva y los datos se guardan en una sola transacción (o todo o
nada: cancelar no cambia nada y nunca queda una cuenta sin contraseña); y, al no haber
nadie identificado, se sustituye todo, también las tablas que una copia antigua no trae,
de modo que nunca se accede a los datos que había. Equivale a borrar los datos del
navegador y cargar la copia, algo que ya puede hacer quien tiene el dispositivo. Las
copias de formato 1 (sin usuarios) no sirven aquí. **Consecuencia asumida:** quien tenga
un archivo de copia puede hacerse con la administración de ese inventario; la copia ya
contenía todos los datos y hay que custodiarla como tal (PRIVACIDAD.md).

## D17. Aulas con responsable, asignación de equipos y texto de la etiqueta (2026-12-03)
**Aulas.** Almacén `spaces` (IndexedDB v3): cada aula o espacio tiene un responsable
(un usuario) y «en calidad de qué» responde (tutoría, coordinación, dirección). Un equipo
puede estar asignado de forma habitual a una persona o a un aula, nunca a ambas
(`assigned_user_id` / `assigned_space_id`). **No es un préstamo:** la cesión con documento
firmado irá aparte. Al eliminar un aula o una persona, sus equipos no se borran: quedan
sin asignar. En el portal de cesión cada docente ve los equipos a su nombre y los de las
aulas de las que responde.

**Texto de la etiqueta.** Probado con la foto real de un HP EliteBook 650 G9: su
DataMatrix es un grabado láser gris sobre plata que ZXing no lee ni recortado y ampliado,
y el reconocimiento de texto (Tesseract) sobre esa foto acertó el número de serie en 1 de
15 preparados y en el resto confundió caracteres. **Decisión:** no incluir OCR en la app
(un número de serie mal leído sin aviso es peor que teclearlo, y supondría unos 10 MB más).
En su lugar, el formulario acepta el texto de la etiqueta («SN# …», «ProdID …», «HP
EliteBook …»), que el propio dispositivo captura con «Escanear texto» (iPad, iPhone y
muchos Android) o que se escribe o pega, y `src/lib/label-parse.ts` rellena serie, marca,
modelo y referencia. La persona lo revisa antes de guardar.

## D18. Cesión y devolución con documento firmado en la PWA (2026-12-04)
**Tres estados.** `pendiente` (documento generado, sin firma; el equipo sigue disponible),
`abierta` (firmada; equipo *prestado*) y `cerrada` (devolución firmada; equipo *disponible*).
La cesión solo cambia de estado al registrar una **prueba**: la firma trazada en pantalla
o la foto del documento impreso y firmado. El estado `pendiente` existe para poder ir a
imprimir y firmar con calma sin perder la solicitud; una pendiente se puede anular, una
firmada no se borra (queda como historial; desde 2027-01-01, hasta que se borra ya devuelta).

**Dónde se guardan firmas y fotos.** Como imagen dentro de la propia cesión (almacén
`loans`, IndexedDB v4): la firma en PNG y la foto reducida a 1600 px en JPEG (unos
100–300 KB). Son datos personales: no salen del dispositivo salvo en la copia de seguridad
(formato 4), que hay que custodiar como tal. Se descartó guardarlas aparte como archivos
porque la copia en un único JSON es lo que hace recuperable el inventario.

**El documento no cambia después de firmado.** La cesión guarda copia del nombre de la
persona y del código, descripción y nº de serie del equipo tal como eran al generarla.

**Cambio 2027-01-01: una cesión devuelta se puede borrar.** Antes ninguna firmada se borraba,
y los nombres y firmas de préstamos terminados no tenían más salida que vaciar el navegador.
Ahora administración puede borrar las *cerradas*, una a una y con confirmación. Las que están
en curso no: son la prueba de quién tiene el equipo. Lo comprueba `deleteClosedLoan`, no solo
la pantalla. Se borra la fila entera, que es donde están las imágenes; el equipo no guarda
referencias a sus cesiones. *Cesión de equipos* muestra a administración la lista de devueltas
porque las de un equipo ya eliminado no tenían desde dónde abrirse. No hay borrado en lote ni
por antigüedad.

**Permisos.** Se comprueban en `src/lib/local/loans.ts`, no solo en las pantallas: un
docente solo solicita a su nombre y solo firma o anula sus cesiones; administración, todas.
Como en D16, es control de acceso de aplicación en un dispositivo compartido, no una firma
electrónica cualificada: la prueba es la imagen de la firma y quién estaba identificado.

**Límites conocidos.** Un equipo, una persona por cesión (sin cesiones en lote). El texto
de condiciones es fijo. La edición con servidor conserva sus préstamos y actas propios.

