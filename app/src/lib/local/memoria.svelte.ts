/**
 * Textos escritos por la persona que una pantalla de la edición PWA necesita
 * recordar al cambiar de pantalla. Viven SOLO en memoria: nunca van en la
 * dirección (quedarían en el historial y, al recargar sin caché, llegarían al
 * servidor web) ni se guardan en el navegador. Se pierden al recargar y al salir.
 */
export const memoria = $state({
	/** Lo buscado en «Equipos». */
	busqueda: '',
	/** Código escaneado o escrito que no existía, para proponerlo en «Nuevo equipo». */
	codigoNuevo: ''
});

export function olvidar() {
	memoria.busqueda = '';
	memoria.codigoNuevo = '';
}
