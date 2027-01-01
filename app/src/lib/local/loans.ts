/**
 * Cesiones de equipos de la edición PWA.
 *
 * Una cesión pasa por tres estados:
 *   pendiente → se ha generado el documento, falta la firma. El equipo sigue disponible.
 *   abierta   → hay firma en pantalla o foto del documento firmado. El equipo está prestado.
 *   cerrada   → se ha firmado (o fotografiado) la devolución. El equipo vuelve a estar disponible.
 *
 * Las firmas y las fotos son datos personales: se guardan solo en este
 * dispositivo (como imagen dentro de la propia cesión) y en la copia de seguridad.
 */
import { now, transaction, wait } from './db';
import type { Device } from '$lib/types';

export type LoanStatus = 'pendiente' | 'abierta' | 'cerrada';

/** Prueba de la firma: trazo hecho en pantalla o foto del papel firmado. */
export type Evidence = {
	kind: 'firma' | 'foto';
	/** Imagen como `data:image/…;base64,…`, para que entre en la copia de seguridad. */
	image: string;
	at: string;
	/** Quién estaba identificado en el dispositivo al registrarla. */
	by_name: string;
};

export type Loan = {
	id: number;
	device_id: number;
	user_id: number;
	// Copia de los datos tal como eran al generar el documento: el documento
	// firmado no debe cambiar aunque luego se edite o elimine el equipo o la persona.
	borrower_name: string;
	device_code: string;
	device_label: string;
	device_serial: string | null;
	status: LoanStatus;
	created_at: string;
	created_by_name: string;
	/** Devolución prevista (`YYYY-MM-DD 12:00:00`), si se indicó. */
	due_at: string | null;
	notes: string | null;
	checkout_at: string | null;
	checkout_evidence: Evidence | null;
	returned_at: string | null;
	return_evidence: Evidence | null;
	return_notes: string | null;
};

/** Quién hace la operación. Un docente solo puede tocar sus propias cesiones. */
export type Actor = { id: number; name: string; role: 'admin' | 'usuario' };

export type LoanResult = { error?: string; id?: number };

/** Número de documento que se imprime: C-0001. */
export const loanNumber = (id: number) => `C-${String(id).padStart(4, '0')}`;

export const LOAN_STATUS_NAME: Record<LoanStatus, string> = {
	pendiente: 'Pendiente de firma',
	abierta: 'Abierta',
	cerrada: 'Devuelto'
};

const puede = (actor: Actor, loan: Loan) => actor.role === 'admin' || loan.user_id === actor.id;
const esImagen = (e: { image: string }) => /^data:image\/(png|jpeg);base64,/.test(e.image);

export async function getLoan(id: number): Promise<Loan | null> {
	const loan = await transaction(['loans'], 'readonly', (tx) =>
		wait<Loan | undefined>(tx.objectStore('loans').get(id))
	);
	return loan ?? null;
}

/** Cesiones, las más recientes primero. */
export async function listLoans(
	filters: { deviceId?: number; userId?: number; enCurso?: boolean } = {}
): Promise<Loan[]> {
	const loans = await transaction(['loans'], 'readonly', (tx) => wait<Loan[]>(tx.objectStore('loans').getAll()));
	return loans
		.filter((l) => {
			if (filters.deviceId && l.device_id !== filters.deviceId) return false;
			if (filters.userId && l.user_id !== filters.userId) return false;
			if (filters.enCurso && l.status === 'cerrada') return false;
			return true;
		})
		.sort((a, b) => b.id - a.id);
}

/** Genera el documento de cesión. Queda pendiente de firma. */
export async function requestLoan(
	input: { deviceId: number; userId: number; dueDate?: string; notes?: string },
	actor: Actor
): Promise<LoanResult> {
	if (actor.role !== 'admin' && input.userId !== actor.id) {
		return { error: 'Solo puedes solicitar equipos a tu nombre.' };
	}
	const dueDate = input.dueDate?.trim() ?? '';
	if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { error: 'La fecha de devolución no es válida.' };

	return transaction(['loans', 'devices', 'users', 'categories'], 'readwrite', async (tx) => {
		const device = await wait<Device | undefined>(tx.objectStore('devices').get(input.deviceId));
		if (!device) return { error: 'El equipo ya no existe.' };
		if (device.status !== 'disponible') return { error: 'El equipo no está disponible.' };

		const persona = await wait<{ id: number; name: string; active: boolean } | undefined>(
			tx.objectStore('users').get(input.userId)
		);
		if (!persona || !persona.active) return { error: 'Esa persona no puede recibir equipos.' };

		const loans = await wait<Loan[]>(tx.objectStore('loans').getAll());
		if (loans.some((l) => l.device_id === device.id && l.status !== 'cerrada')) {
			return { error: 'Este equipo ya tiene una cesión en curso.' };
		}

		const categoria = device.category_id
			? await wait<{ name: string } | undefined>(tx.objectStore('categories').get(device.category_id))
			: undefined;
		const descripcion = [device.brand, device.model].filter(Boolean).join(' ');
		const fila: Omit<Loan, 'id'> = {
			device_id: device.id,
			user_id: persona.id,
			borrower_name: persona.name,
			device_code: device.code,
			device_label: device.name || descripcion || categoria?.name || 'Equipo',
			device_serial: device.serial,
			status: 'pendiente',
			created_at: now(),
			created_by_name: actor.name,
			due_at: dueDate ? `${dueDate} 12:00:00` : null,
			notes: input.notes?.trim() || null,
			checkout_at: null,
			checkout_evidence: null,
			returned_at: null,
			return_evidence: null,
			return_notes: null
		};
		const id = await wait(tx.objectStore('loans').add(fila));
		return { id: Number(id) };
	});
}

/** Anula una solicitud que aún no se ha firmado. */
export async function cancelLoan(id: number, actor: Actor): Promise<LoanResult> {
	return transaction(['loans'], 'readwrite', async (tx) => {
		const store = tx.objectStore('loans');
		const loan = await wait<Loan | undefined>(store.get(id));
		if (!loan) return {};
		if (!puede(actor, loan)) return { error: 'Esta cesión no es tuya.' };
		if (loan.status !== 'pendiente') return { error: 'Una cesión ya firmada no se puede anular: hay que devolver el equipo.' };
		await wait(store.delete(id));
		return {};
	});
}

/**
 * Borra una cesión ya devuelta, con su documento y las imágenes de las dos firmas
 * (van dentro de la propia cesión). Solo administración; nunca una en curso, porque
 * es la prueba de quién tiene el equipo. El equipo no guarda ninguna referencia a ella.
 */
export async function deleteClosedLoan(id: number, actor: Actor): Promise<LoanResult> {
	if (actor.role !== 'admin') return { error: 'Solo administración puede borrar una cesión.' };
	return transaction(['loans'], 'readwrite', async (tx) => {
		const store = tx.objectStore('loans');
		const loan = await wait<Loan | undefined>(store.get(id));
		if (!loan) return { error: 'La cesión ya no existe.' };
		if (loan.status !== 'cerrada') return { error: 'Esta cesión está en curso: no se puede borrar hasta que se devuelva el equipo.' };
		await wait(store.delete(id));
		return {};
	});
}

/** Cambia el estado del equipo, si sigue existiendo. */
async function marcarEquipo(tx: IDBTransaction, deviceId: number, de: string, a: Device['status']) {
	const store = tx.objectStore('devices');
	const device = await wait<Device | undefined>(store.get(deviceId));
	if (device && device.status === de) await wait(store.put({ ...device, status: a, updated_at: now() }));
}

/** Abre la cesión: solo con la firma o con la foto del documento firmado. */
export async function openLoan(
	id: number,
	evidence: Pick<Evidence, 'kind' | 'image'>,
	actor: Actor
): Promise<LoanResult> {
	if (!esImagen(evidence)) return { error: 'Falta la firma o la foto del documento.' };
	return transaction(['loans', 'devices'], 'readwrite', async (tx) => {
		const store = tx.objectStore('loans');
		const loan = await wait<Loan | undefined>(store.get(id));
		if (!loan) return { error: 'La cesión ya no existe.' };
		if (!puede(actor, loan)) return { error: 'Esta cesión no es tuya.' };
		if (loan.status !== 'pendiente') return { error: 'Esta cesión ya estaba firmada.' };
		const device = await wait<Device | undefined>(tx.objectStore('devices').get(loan.device_id));
		if (!device || device.status !== 'disponible') return { error: 'El equipo ya no está disponible.' };

		const at = now();
		await wait(
			store.put({
				...loan,
				status: 'abierta',
				checkout_at: at,
				checkout_evidence: { ...evidence, at, by_name: actor.name }
			} satisfies Loan)
		);
		await marcarEquipo(tx, loan.device_id, 'disponible', 'prestado');
		return { id };
	});
}

/** Cierra la cesión: solo con la firma o con la foto del documento de devolución. */
export async function closeLoan(
	id: number,
	evidence: Pick<Evidence, 'kind' | 'image'>,
	returnNotes: string,
	actor: Actor
): Promise<LoanResult> {
	if (!esImagen(evidence)) return { error: 'Falta la firma o la foto del documento.' };
	return transaction(['loans', 'devices'], 'readwrite', async (tx) => {
		const store = tx.objectStore('loans');
		const loan = await wait<Loan | undefined>(store.get(id));
		if (!loan) return { error: 'La cesión ya no existe.' };
		if (!puede(actor, loan)) return { error: 'Esta cesión no es tuya.' };
		if (loan.status !== 'abierta') return { error: 'Esta cesión no está abierta.' };

		const at = now();
		await wait(
			store.put({
				...loan,
				status: 'cerrada',
				returned_at: at,
				return_evidence: { ...evidence, at, by_name: actor.name },
				return_notes: returnNotes.trim() || null
			} satisfies Loan)
		);
		await marcarEquipo(tx, loan.device_id, 'prestado', 'disponible');
		return { id };
	});
}
