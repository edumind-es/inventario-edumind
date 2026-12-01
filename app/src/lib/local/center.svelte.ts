/**
 * Nombre del centro, compartido entre la barra lateral y la pantalla de
 * ajustes de la PWA (se actualiza al guardar, sin recargar).
 */
import { getSetting } from './store';

export const center = $state({ name: '' });

export async function loadCenter() {
	center.name = await getSetting('center_name', 'Centro Educativo');
}
