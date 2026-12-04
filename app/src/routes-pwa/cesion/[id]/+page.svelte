<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import SignaturePad from '$lib/components/SignaturePad.svelte';
	import { auth } from '$lib/local/auth.svelte';
	import { center } from '$lib/local/center.svelte';
	import { formatDate, formatDateTime } from '$lib/format';
	import { photoToDataUrl } from '$lib/local/image';
	import {
		LOAN_STATUS_NAME,
		cancelLoan,
		closeLoan,
		getLoan,
		loanNumber,
		openLoan,
		type Actor,
		type Loan
	} from '$lib/local/loans';

	const id = Number(page.params.id);

	// En el portal de cesión cada persona solo ve y firma sus propias cesiones.
	const actor = $derived<Actor | null>(
		auth.user
			? {
					id: auth.user.id,
					name: auth.user.name,
					role: auth.user.role === 'admin' && auth.portal === 'admin' ? 'admin' : 'usuario'
				}
			: null
	);

	let loan = $state.raw<Loan | null>(null);
	let loaded = $state(false);
	let error = $state<string | null>(null);
	let busy = $state(false);

	// Qué documento se muestra: el de cesión o el de devolución.
	let doc = $state<'cesion' | 'devolucion'>('cesion');
	// Cómo se firma: en pantalla, o en papel con foto del documento firmado.
	let modo = $state<'pantalla' | 'papel'>('pantalla');
	let firma = $state<string | null>(null);
	let foto = $state<string | null>(null);
	let returnNotes = $state('');
	let confirmCancel = $state(false);

	async function cargar() {
		const l = await getLoan(id);
		loan = l && actor && (actor.role === 'admin' || l.user_id === actor.id) ? l : null;
		loaded = true;
	}
	onMount(cargar);

	// Hay algo que firmar cuando el documento a la vista es el del paso pendiente.
	const porFirmar = $derived(
		!!loan && ((loan.status === 'pendiente' && doc === 'cesion') || (loan.status === 'abierta' && doc === 'devolucion'))
	);
	const evidencia = $derived(doc === 'cesion' ? loan?.checkout_evidence : loan?.return_evidence);
	const imagen = $derived(modo === 'pantalla' ? firma : foto);

	function ver(cual: 'cesion' | 'devolucion') {
		doc = cual;
		firma = null;
		foto = null;
		error = null;
	}

	async function onPhoto(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // permite repetir la foto
		if (!file) return;
		error = null;
		try {
			foto = await photoToDataUrl(file);
		} catch (err) {
			console.error(err);
			error = 'No se pudo leer esa imagen. Prueba a hacer la foto otra vez.';
		}
	}

	async function registrar() {
		if (!loan || !actor || !imagen) return;
		busy = true;
		error = null;
		try {
			const prueba = { kind: modo === 'pantalla' ? ('firma' as const) : ('foto' as const), image: imagen };
			const result =
				doc === 'cesion'
					? await openLoan(loan.id, prueba, actor)
					: await closeLoan(loan.id, prueba, returnNotes, actor);
			if (result.error) {
				error = result.error;
				return;
			}
			firma = null;
			foto = null;
			await cargar();
		} catch (err) {
			console.error(err);
			error = 'No se pudo guardar. Puede que el dispositivo esté sin espacio: haz una copia de seguridad y avisa a administración.';
		} finally {
			busy = false;
		}
	}

	async function anular() {
		if (!loan || !actor) return;
		const result = await cancelLoan(loan.id, actor);
		if (result.error) {
			error = result.error;
			confirmCancel = false;
			return;
		}
		await goto(`${base}/cesion`);
	}
</script>

<svelte:head>
	<title>{loan ? `Cesión ${loanNumber(loan.id)}` : 'Cesión'} · Inventario EDUmind</title>
</svelte:head>

{#if loan}
	<div class="mx-auto max-w-3xl">
		<nav class="mb-4 text-sm text-slate-500 print:hidden">
			<a href="{base}/cesion" class="hover:underline">Cesión</a> ·
			<span class="font-mono">{loanNumber(loan.id)}</span>
		</nav>

		<div class="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
			<div class="flex items-center gap-3">
				<h1 class="text-2xl font-bold text-slate-900">Cesión {loanNumber(loan.id)}</h1>
				<span
					class="badge {loan.status === 'pendiente'
						? 'bg-amber-100 text-amber-800'
						: loan.status === 'abierta'
							? 'bg-sky-100 text-sky-800'
							: 'bg-emerald-100 text-emerald-800'}"
				>
					{LOAN_STATUS_NAME[loan.status]}
				</span>
			</div>
			<div class="flex flex-wrap gap-2">
				{#if loan.status !== 'pendiente'}
					<button class={doc === 'cesion' ? 'btn-primary' : 'btn-secondary'} onclick={() => ver('cesion')}>
						Documento de cesión
					</button>
					<button class={doc === 'devolucion' ? 'btn-primary' : 'btn-secondary'} onclick={() => ver('devolucion')}>
						{loan.status === 'abierta' ? 'Devolver el equipo' : 'Documento de devolución'}
					</button>
				{/if}
			</div>
		</div>

		{#if error}
			<p class="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700 print:hidden" role="alert">
				{error}
			</p>
		{/if}

		{#if loan.status === 'pendiente'}
			<p class="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 print:hidden">
				La cesión todavía no está abierta. Se abrirá al firmar aquí abajo o al guardar la foto del documento firmado.
			</p>
		{/if}

		<!-- Documento: lo único que sale al imprimir -->
		<article class="card p-8 text-slate-800 print:border-0 print:p-0 print:shadow-none" data-documento={doc}>
			<header class="border-b border-slate-300 pb-4">
				<p class="text-sm font-semibold uppercase tracking-wide text-slate-500">{center.name}</p>
				<h2 class="mt-1 text-xl font-bold text-slate-900">
					{doc === 'cesion' ? 'Documento de cesión de equipo' : 'Documento de devolución de equipo'}
				</h2>
				<p class="text-sm text-slate-600">
					N.º <span class="font-mono font-semibold">{loanNumber(loan.id)}</span> ·
					{doc === 'cesion'
						? formatDate(loan.checkout_at ?? loan.created_at)
						: formatDate(loan.returned_at ?? new Date().toISOString())}
				</p>
			</header>

			<dl class="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2 print:grid-cols-2">
				<div>
					<dt class="text-xs font-medium uppercase text-slate-500">Persona</dt>
					<dd class="font-semibold">{loan.borrower_name}</dd>
				</div>
				<div>
					<dt class="text-xs font-medium uppercase text-slate-500">Equipo</dt>
					<dd><span class="font-mono font-semibold">{loan.device_code}</span> · {loan.device_label}</dd>
				</div>
				<div>
					<dt class="text-xs font-medium uppercase text-slate-500">N.º de serie</dt>
					<dd class="font-mono">{loan.device_serial || '—'}</dd>
				</div>
				<div>
					<dt class="text-xs font-medium uppercase text-slate-500">Devolución prevista</dt>
					<dd>{loan.due_at ? formatDate(loan.due_at) : 'Cuando el centro lo solicite'}</dd>
				</div>
				{#if doc === 'devolucion'}
					<div>
						<dt class="text-xs font-medium uppercase text-slate-500">Cedido el</dt>
						<dd>{formatDate(loan.checkout_at)}</dd>
					</div>
				{/if}
				{#if loan.notes}
					<div class="sm:col-span-2 print:col-span-2">
						<dt class="text-xs font-medium uppercase text-slate-500">Observaciones de la cesión</dt>
						<dd class="whitespace-pre-line">{loan.notes}</dd>
					</div>
				{/if}
			</dl>

			{#if doc === 'cesion'}
				<div class="mt-5 space-y-2 text-sm leading-relaxed">
					<p>
						<strong>{loan.borrower_name}</strong> recibe en cesión de uso el equipo descrito, propiedad del centro, y
						se compromete a:
					</p>
					<ol class="list-decimal space-y-1 pl-5">
						<li>Usarlo para su labor en el centro y cuidarlo con la diligencia debida.</li>
						<li>No cederlo a terceras personas ni alterar su etiqueta de inventario.</li>
						<li>Comunicar cuanto antes cualquier avería, pérdida o robo.</li>
						<li>Devolverlo en la fecha prevista o cuando el centro lo solicite.</li>
					</ol>
				</div>
			{:else}
				<div class="mt-5 space-y-2 text-sm leading-relaxed">
					<p><strong>{loan.borrower_name}</strong> devuelve al centro el equipo descrito.</p>
					<p>
						<span class="font-medium">Estado en que se devuelve:</span>
						{#if loan.status === 'cerrada'}
							{loan.return_notes || 'Sin incidencias.'}
						{:else}
							<span class="whitespace-pre-line">{returnNotes.trim() || '______________________________________________'}</span>
						{/if}
					</p>
				</div>
			{/if}

			<div class="mt-8 max-w-sm">
				<p class="text-xs font-medium uppercase text-slate-500">
					Firma de {loan.borrower_name}
				</p>
				{#if evidencia?.kind === 'firma'}
					<img class="mt-1 h-28 w-full rounded border border-slate-200 object-contain" src={evidencia.image} alt="Firma" />
					<p class="mt-1 text-xs text-slate-500">Firmado en pantalla el {formatDateTime(evidencia.at)}.</p>
				{:else if evidencia?.kind === 'foto'}
					<p class="mt-1 rounded border border-slate-200 px-3 py-2 text-sm">
						Firmado en papel. Foto del documento registrada el {formatDateTime(evidencia.at)}.
					</p>
				{:else}
					<div class="mt-1 h-28 rounded border border-slate-400"></div>
					<p class="mt-1 text-xs text-slate-500">Fecha: ____ / ____ / ________</p>
				{/if}
			</div>
		</article>

		{#if evidencia?.kind === 'foto'}
			<section class="card mt-4 p-6 print:hidden">
				<h2 class="mb-3 font-semibold text-slate-900">Foto del documento firmado</h2>
				<img class="w-full rounded-lg border border-slate-200" src={evidencia.image} alt="Documento firmado" />
				<p class="mt-2 text-xs text-slate-500">Registrada por {evidencia.by_name} el {formatDateTime(evidencia.at)}.</p>
			</section>
		{/if}

		{#if porFirmar}
			<section class="card mt-4 p-6 print:hidden">
				<h2 class="font-semibold text-slate-900">
					{doc === 'cesion' ? 'Firmar y abrir la cesión' : 'Firmar y cerrar la cesión'}
				</h2>

				{#if doc === 'devolucion'}
					<label class="label mt-4" for="return_notes">Estado en que se devuelve (opcional)</label>
					<textarea
						class="input"
						id="return_notes"
						rows="2"
						bind:value={returnNotes}
						placeholder="Sin incidencias / falta el cargador / pantalla rayada…"
					></textarea>
				{/if}

				<fieldset class="mt-4 flex flex-wrap gap-2">
					<legend class="sr-only">Forma de firmar</legend>
					<button class={modo === 'pantalla' ? 'btn-primary' : 'btn-secondary'} type="button" onclick={() => (modo = 'pantalla')}>
						Firmar en pantalla
					</button>
					<button class={modo === 'papel' ? 'btn-primary' : 'btn-secondary'} type="button" onclick={() => (modo = 'papel')}>
						Imprimir y firmar en papel
					</button>
				</fieldset>

				{#if modo === 'pantalla'}
					<div class="mt-4">
						<SignaturePad onchange={(img) => (firma = img)} />
					</div>
				{:else}
					<ol class="mt-4 list-decimal space-y-3 pl-5 text-sm text-slate-700">
						<li>
							Imprime el documento.
							<button class="btn-secondary ml-2 px-3 py-1.5" type="button" onclick={() => window.print()}>Imprimir</button>
						</li>
						<li>Fírmalo a mano.</li>
						<li>
							Haz una foto del documento firmado.
							<label class="btn-secondary ml-2 px-3 py-1.5">
								{foto ? 'Repetir la foto' : 'Fotografiar'}
								<!-- En móvil y tablet `capture` abre la cámara; en ordenador, el selector de archivos -->
								<input class="sr-only" type="file" accept="image/*" capture="environment" onchange={onPhoto} />
							</label>
						</li>
					</ol>
					{#if foto}
						<img class="mt-3 max-h-96 rounded-lg border border-slate-200" src={foto} alt="Foto del documento firmado" />
					{/if}
					<p class="mt-3 text-xs text-slate-500">
						Puedes salir e imprimir con calma: la solicitud queda guardada y la encontrarás en «Cesión».
					</p>
				{/if}

				<div class="mt-5 flex flex-wrap gap-2">
					<button class="btn-primary" type="button" disabled={!imagen || busy} onclick={registrar}>
						{doc === 'cesion' ? 'Guardar y abrir la cesión' : 'Guardar y cerrar la cesión'}
					</button>
					{#if loan.status === 'pendiente'}
						<button class="btn-secondary" type="button" onclick={() => (confirmCancel = true)}>Anular la solicitud</button>
					{/if}
				</div>
			</section>
		{:else}
			<div class="mt-4 flex gap-2 print:hidden">
				<button class="btn-secondary" type="button" onclick={() => window.print()}>Imprimir este documento</button>
				<a class="btn-secondary" href="{base}/devices/{loan.device_id}">Ver el equipo</a>
			</div>
		{/if}
	</div>

	{#if confirmCancel}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
			<div class="card w-full max-w-md p-6">
				<h2 class="text-lg font-bold text-slate-900">Anular la solicitud {loanNumber(loan.id)}</h2>
				<p class="mt-2 text-slate-600">Se elimina el documento sin firmar. El equipo sigue disponible.</p>
				<div class="mt-6 flex justify-end gap-2">
					<button class="btn-secondary" onclick={() => (confirmCancel = false)}>Volver</button>
					<button class="btn-danger" onclick={anular}>Sí, anular</button>
				</div>
			</div>
		</div>
	{/if}
{:else if loaded}
	<p class="card p-10 text-center text-slate-600">
		Cesión no encontrada. <a class="text-brand-700 hover:underline" href="{base}/cesion">Volver a Cesión</a>
	</p>
{/if}
