/**
 * Lectura del formulario de equipo. Sin dependencias de servidor: lo usan
 * tanto la edición con servidor ($lib/server/queries) como la PWA ($lib/local).
 */
import type { DeviceStatus } from './types';

export type DeviceInput = {
	category_id: number | null;
	code: string;
	name: string | null;
	brand: string | null;
	model: string | null;
	serial: string | null;
	location: string | null;
	status: DeviceStatus;
	notes: string | null;
};

export function readDeviceForm(form: FormData): DeviceInput {
	const str = (k: string) => {
		const v = String(form.get(k) ?? '').trim();
		return v || null;
	};
	const catRaw = String(form.get('category_id') ?? '').trim();
	const status = String(form.get('status') ?? 'disponible').trim();
	return {
		category_id: catRaw ? Number(catRaw) : null,
		code: String(form.get('code') ?? '').trim().toUpperCase(),
		name: str('name'),
		brand: str('brand'),
		model: str('model'),
		serial: str('serial'),
		location: str('location'),
		status: (['disponible', 'mantenimiento', 'baja'].includes(status)
			? status
			: 'disponible') as DeviceStatus,
		notes: str('notes')
	};
}
