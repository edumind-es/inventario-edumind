<script lang="ts">
	import { onMount } from 'svelte';
	import QRCode from 'qrcode';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { auth } from '$lib/local/auth.svelte';
	import { formatDate } from '$lib/format';
	import { buildQrPayload } from '$lib/qr';
	import { deleteDevice, getDeviceView, type LocalDeviceView } from '$lib/local/store';
	import { LOAN_STATUS_NAME, listLoans, loanNumber, requestLoan, type Loan } from '$lib/local/loans';
	import { listUsers, type LocalUser } from '$lib/local/users';

	const id = Number(page.params.id);
	// En el portal de cesión la ficha es solo de consulta.
	const isAdmin = $derived(auth.user?.role === 'admin' && auth.portal === 'admin');

	let d = $state<LocalDeviceView | null>(null);
	let loaded = $state(false);
	let qrSvg = $state('');
	let confirmDelete = $state(false);

	/* ------------------------------- Cesiones ------------------------------- */
	let loans = $state.raw<Loan[]>([]);
	let people = $state<LocalUser[]>([]);
	let borrower = $state('');
	let dueDate = $state('');
	let loanNotes = $state('');
	let loanError = $state<string | null>(null);

	// La cesión sin cerrar de este equipo, si la hay.
	const enCurso = $derived(loans.find((l) => l.status !== 'cerrada') ?? null);
	// Un docente solo puede abrir los documentos de sus propias cesiones.
	const puedeVer = (l: Loan) => isAdmin || l.user_id === auth.user?.id;

	async function solicitar(e: SubmitEvent) {
		e.preventDefault();
		if (!auth.user) return;
		loanError = null;
		const result = await requestLoan(
			{ deviceId: id, userId: isAdmin ? Number(borrower) : auth.user.id, dueDate, notes: loanNotes },
			{ id: auth.user.id, name: auth.user.name, role: isAdmin ? 'admin' : 'usuario' }
		);
		if (result.error) loanError = result.error;
		else await goto(`${base}/cesion/${result.id}`);
	}

	onMount(async () => {
		d = await getDeviceView(id);
		loans = await listLoans({ deviceId: id });
		if (isAdmin) people = (await listUsers()).filter((u) => u.active);
		loaded = true;
		if (d) {
			// Mismo contenido de QR que la edición con servidor: las etiquetas valen para las dos.
			qrSvg = await QRCode.toString(buildQrPayload(d.code, d.category_code), {
				type: 'svg',
				margin: 1,
				errorCorrectionLevel: 'M'
			});
		}
	});

	async function remove() {
		if (!isAdmin) return;
		const result = await deleteDevice(id);
		confirmDelete = false;
		if (result.error) loanError = result.error;
		else await goto(`${base}/devices`);
	}
</script>

<svelte:head>
	<title>{d?.code ?? 'Equipo'} · Inventario EDUmind</title>
</svelte:head>

{#if d}
	<nav class="mb-4 text-sm text-slate-500">
		{#if isAdmin}
			<a href="{base}/devices" class="hover:underline">Equipos</a> ·
		{:else}
			<a href="{base}/cesion" class="hover:underline">Cesión</a> ·
		{/if}
		<span class="font-mono">{d.code}</span>
	</nav>

	<div class="mb-6 flex flex-wrap items-start justify-between gap-3">
		<div>
			<div class="flex items-center gap-3">
				<h1 class="font-mono text-2xl font-bold text-slate-900">{d.code}</h1>
				<StatusBadge status={d.status} />
			</div>
			<p class="mt-1 text-lg text-slate-700">{d.name || d.model || d.category_name || 'Equipo'}</p>
		</div>
		{#if isAdmin}
			<div class="flex gap-2">
				<a class="btn-secondary" href="{base}/devices/{d.id}/edit">Editar</a>
				<button class="btn-danger" onclick={() => (confirmDelete = true)}>Eliminar</button>
			</div>
		{/if}
	</div>

	<div class="grid gap-6 lg:grid-cols-3">
		<section class="card p-6 lg:col-span-2">
			<h2 class="mb-4 font-semibold text-slate-900">Datos del equipo</h2>
			<dl class="grid gap-x-6 gap-y-4 sm:grid-cols-2">
				<div>
					<dt class="text-xs font-medium uppercase text-slate-400">Categoría</dt>
					<dd class="text-slate-800">{d.category_name || '—'}</dd>
				</div>
				<div>
					<dt class="text-xs font-medium uppercase text-slate-400">Ubicación</dt>
					<dd class="text-slate-800">{d.location || '—'}</dd>
				</div>
				<div class="sm:col-span-2">
					<dt class="text-xs font-medium uppercase text-slate-400">Asignado a</dt>
					<dd class="text-slate-800">{d.assigned_label || 'Nadie (equipo de uso común)'}</dd>
				</div>
				<div>
					<dt class="text-xs font-medium uppercase text-slate-400">Marca</dt>
					<dd class="text-slate-800">{d.brand || '—'}</dd>
				</div>
				<div>
					<dt class="text-xs font-medium uppercase text-slate-400">Modelo</dt>
					<dd class="text-slate-800">{d.model || '—'}</dd>
				</div>
				<div>
					<dt class="text-xs font-medium uppercase text-slate-400">Nº de serie</dt>
					<dd class="font-mono text-slate-800">{d.serial || '—'}</dd>
				</div>
				<div>
					<dt class="text-xs font-medium uppercase text-slate-400">Alta</dt>
					<dd class="text-slate-800">{formatDate(d.created_at)}</dd>
				</div>
				{#if d.notes}
					<div class="sm:col-span-2">
						<dt class="text-xs font-medium uppercase text-slate-400">Notas</dt>
						<dd class="whitespace-pre-line text-slate-800">{d.notes}</dd>
					</div>
				{/if}
			</dl>
		</section>

		<section class="card p-6 lg:col-span-2 lg:row-start-2" id="cesion">
			<h2 class="mb-4 font-semibold text-slate-900">Cesión</h2>
			{#if loanError}
				<p class="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert">{loanError}</p>
			{/if}
			{#if enCurso}
				<p class="text-slate-700">
					{enCurso.status === 'abierta' ? 'Prestado a' : 'Solicitado por'}
					<strong>{enCurso.borrower_name}</strong>
					{#if enCurso.status === 'abierta'}desde el {formatDate(enCurso.checkout_at)}{/if}
					{#if enCurso.due_at}· devolución prevista el {formatDate(enCurso.due_at)}{/if}
					<span class="badge ml-1 bg-slate-100 text-slate-700">{LOAN_STATUS_NAME[enCurso.status]}</span>
				</p>
				{#if puedeVer(enCurso)}
					<a class="btn-primary mt-4" href="{base}/cesion/{enCurso.id}">
						{enCurso.status === 'abierta' ? 'Ver documento o devolver' : 'Firmar el documento'}
					</a>
				{/if}
			{:else if d.status === 'disponible'}
				<form class="grid gap-4 sm:grid-cols-2" onsubmit={solicitar}>
					{#if isAdmin}
						<div>
							<label class="label" for="loan_user">Se cede a *</label>
							<select class="input" id="loan_user" bind:value={borrower} required>
								<option value="">Selecciona…</option>
								{#each people as u (u.id)}
									<option value={String(u.id)}>{u.name}</option>
								{/each}
							</select>
						</div>
					{/if}
					<div>
						<label class="label" for="loan_due">Devolución prevista (opcional)</label>
						<input class="input" id="loan_due" type="date" bind:value={dueDate} />
					</div>
					<div class="sm:col-span-2">
						<label class="label" for="loan_notes">Observaciones (opcional)</label>
						<input class="input" id="loan_notes" bind:value={loanNotes} placeholder="Con cargador y funda" />
					</div>
					<div class="sm:col-span-2">
						<button class="btn-primary" type="submit">
							{isAdmin ? 'Generar documento de cesión' : 'Solicitar este equipo'}
						</button>
						<p class="mt-2 text-xs text-slate-500">
							Se genera el documento. La cesión se abre al firmarlo en pantalla o al fotografiarlo firmado.
						</p>
					</div>
				</form>
			{:else}
				<p class="text-slate-600">Este equipo no se puede ceder ahora: no está disponible.</p>
			{/if}

			{#if isAdmin && loans.some((l) => l.status === 'cerrada')}
				<h3 class="mb-2 mt-6 text-sm font-semibold text-slate-900">Historial</h3>
				<ul class="divide-y divide-slate-100 text-sm">
					{#each loans.filter((l) => l.status === 'cerrada') as l (l.id)}
						<li class="flex flex-wrap items-center justify-between gap-2 py-2">
							<span>
								<a class="font-mono font-semibold text-brand-700 hover:underline" href="{base}/cesion/{l.id}">
									{loanNumber(l.id)}
								</a>
								· {l.borrower_name}
							</span>
							<span class="text-slate-500">{formatDate(l.checkout_at)} → {formatDate(l.returned_at)}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<aside class="lg:row-start-1 lg:col-start-3">
			<section class="card p-6 text-center">
				<h2 class="mb-3 font-semibold text-slate-900">Código QR</h2>
				<!-- SVG generado en el navegador por la librería qrcode a partir del código del equipo -->
				<div class="mx-auto w-44">{@html qrSvg}</div>
				<p class="mt-3 font-mono text-lg font-bold text-slate-900">{d.code}</p>
				<p class="text-sm text-slate-500">{d.category_name || ''}</p>
			</section>
		</aside>
	</div>

	{#if confirmDelete}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
			<div class="card w-full max-w-md p-6">
				<h2 class="text-lg font-bold text-slate-900">Eliminar equipo {d.code}</h2>
				<p class="mt-2 text-slate-600">Se borrará el equipo de este inventario. Esta acción no se puede deshacer.</p>
				<div class="mt-6 flex justify-end gap-2">
					<button class="btn-secondary" onclick={() => (confirmDelete = false)}>Cancelar</button>
					<button class="btn-danger" onclick={remove}>Sí, eliminar</button>
				</div>
			</div>
		</div>
	{/if}
{:else if loaded}
	<p class="card p-10 text-center text-slate-600">
		Equipo no encontrado. <a class="text-brand-700 hover:underline" href="{base}/">Volver al inicio</a>
	</p>
{/if}
