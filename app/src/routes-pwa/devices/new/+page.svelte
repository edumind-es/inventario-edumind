<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import DeviceForm from '$lib/components/DeviceForm.svelte';
	import { readDeviceForm } from '$lib/device-input';
	import { createDevice, listAssignees, listCategories, type Assignee } from '$lib/local/store';
	import type { Category } from '$lib/types';

	let categories = $state<Category[] | null>(null);
	let assignees = $state<Assignee[]>([]);
	let error = $state<string | null>(null);
	// Si se llega desde «Escanear» con un código que no existía, se propone ese código.
	let values = $state<Record<string, string> | null>(
		page.url.searchParams.get('code') ? { code: page.url.searchParams.get('code')! } : null
	);

	onMount(async () => {
		[categories, assignees] = await Promise.all([listCategories(), listAssignees()]);
	});

	async function save(form: FormData) {
		const result = await createDevice(readDeviceForm(form), String(form.get('assigned') ?? ''));
		if (result.error) {
			error = result.error;
			values = Object.fromEntries(form) as Record<string, string>;
			return;
		}
		await goto(`${base}/devices/${result.id}`);
	}
</script>

<svelte:head>
	<title>Nuevo equipo · Inventario EDUmind</title>
</svelte:head>

<div class="mx-auto max-w-3xl">
	<nav class="mb-4 text-sm text-slate-500">
		<a href="{base}/devices" class="hover:underline">Equipos</a> · <span>Nuevo equipo</span>
	</nav>
	<h1 class="mb-6 text-2xl font-bold text-slate-900">Nuevo equipo</h1>
	{#if categories}
		<DeviceForm {categories} {values} {error} {assignees} submitLabel="Crear equipo" onsave={save} />
	{/if}
</div>
