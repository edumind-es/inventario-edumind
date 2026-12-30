<script lang="ts">
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { formatDateTime } from '$lib/format';
	import { deviceCounts, getSetting } from '$lib/local/store';

	let counts = $state({ total: 0, disponibles: 0, prestados: 0, mantenimiento: 0, baja: 0 });
	let lastBackup = $state('');
	let ready = $state(false);

	onMount(async () => {
		[counts, lastBackup] = await Promise.all([deviceCounts(), getSetting('last_backup_at')]);
		ready = true;
	});

	const cards = $derived([
		{ label: 'Equipos totales', value: counts.total, tone: 'text-slate-900', href: '/devices' },
		{ label: 'Disponibles', value: counts.disponibles, tone: 'text-emerald-600', href: '/devices?status=disponible' },
		{ label: 'Prestados', value: counts.prestados, tone: 'text-amber-600', href: '/devices?status=prestado' },
		{ label: 'Mantenimiento', value: counts.mantenimiento, tone: 'text-sky-600', href: '/devices?status=mantenimiento' },
		{ label: 'De baja', value: counts.baja, tone: 'text-slate-500', href: '/devices?status=baja' }
	]);
</script>

<svelte:head>
	<title>Panel · Inventario EDUmind</title>
</svelte:head>

<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
	<div>
		<h1 class="text-2xl font-bold text-slate-900">Panel</h1>
		<p class="text-slate-600">Estado general del inventario guardado en este equipo.</p>
	</div>
	<div class="flex gap-2">
		<a class="btn-secondary" href="{base}/scan">Escanear</a>
		<a class="btn-primary" href="{base}/devices/new">Nuevo equipo</a>
	</div>
</div>

<div class="grid grid-cols-2 gap-4 lg:grid-cols-5">
	{#each cards as c (c.label)}
		<a href="{base}{c.href}" class="card p-5 transition-shadow hover:shadow-md">
			<p class="text-sm font-medium text-slate-500">{c.label}</p>
			<p class="mt-1 text-3xl font-bold {c.tone}">{ready ? c.value : '…'}</p>
		</a>
	{/each}
</div>

{#if ready}
	<section class="card mt-8 flex flex-wrap items-center justify-between gap-3 p-5">
		<div>
			<h2 class="font-semibold text-slate-900">Copia de seguridad</h2>
			<p class="text-sm text-slate-600">
				{#if lastBackup}
					Última copia descargada: {formatDateTime(lastBackup)}.
				{:else if counts.total > 0}
					<span class="font-medium text-amber-700">Todavía no has descargado ninguna copia.</span>
				{:else}
					Cuando tengas equipos dados de alta, descarga una copia de vez en cuando.
				{/if}
				Si se borran los datos del navegador, la copia es la única forma de recuperar el inventario.
			</p>
		</div>
		<a class="btn-secondary" href="{base}/settings">Ir a copia de seguridad</a>
	</section>
{/if}
