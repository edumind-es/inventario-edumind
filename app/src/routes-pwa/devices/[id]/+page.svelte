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

	const id = Number(page.params.id);
	// En el portal de cesión la ficha es solo de consulta.
	const isAdmin = $derived(auth.user?.role === 'admin' && auth.portal === 'admin');

	let d = $state<LocalDeviceView | null>(null);
	let loaded = $state(false);
	let qrSvg = $state('');
	let confirmDelete = $state(false);

	onMount(async () => {
		d = await getDeviceView(id);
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
		await deleteDevice(id);
		await goto(`${base}/devices`);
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

		<aside>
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
