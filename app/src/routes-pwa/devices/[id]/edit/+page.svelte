<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import DeviceForm from '$lib/components/DeviceForm.svelte';
	import { readDeviceForm } from '$lib/device-input';
	import {
		getDeviceView,
		listAssignees,
		listCategories,
		updateDevice,
		type Assignee,
		type LocalDeviceView
	} from '$lib/local/store';
	import type { Category } from '$lib/types';

	const id = Number(page.params.id);

	let device = $state<LocalDeviceView | null>(null);
	let categories = $state<Category[]>([]);
	let assignees = $state<Assignee[]>([]);
	let loaded = $state(false);
	let error = $state<string | null>(null);
	let values = $state<Record<string, string> | null>(null);

	onMount(async () => {
		[device, categories, assignees] = await Promise.all([getDeviceView(id), listCategories(), listAssignees()]);
		loaded = true;
	});

	async function save(form: FormData) {
		const result = await updateDevice(id, readDeviceForm(form), String(form.get('assigned') ?? ''));
		if (result.error) {
			error = result.error;
			values = Object.fromEntries(form) as Record<string, string>;
			return;
		}
		await goto(`${base}/devices/${id}`);
	}
</script>

<svelte:head>
	<title>Editar {device?.code ?? 'equipo'} · Inventario EDUmind</title>
</svelte:head>

<div class="mx-auto max-w-3xl">
	{#if device}
		<nav class="mb-4 text-sm text-slate-500">
			<a href="{base}/devices" class="hover:underline">Equipos</a> ·
			<a href="{base}/devices/{device.id}" class="font-mono hover:underline">{device.code}</a> ·
			<span>Editar</span>
		</nav>
		<h1 class="mb-6 text-2xl font-bold text-slate-900">Editar equipo</h1>
		<DeviceForm
			{categories}
			{device}
			{values}
			{error}
			{assignees}
			assigned={device.assigned}
			submitLabel="Guardar cambios"
			onsave={save}
		/>
	{:else if loaded}
		<p class="card p-10 text-center text-slate-600">
			Equipo no encontrado. <a class="text-brand-700 hover:underline" href="{base}/devices">Volver a equipos</a>
		</p>
	{/if}
</div>
