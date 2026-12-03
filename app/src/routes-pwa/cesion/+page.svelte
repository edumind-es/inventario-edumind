<script lang="ts">
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import { auth } from '$lib/local/auth.svelte';
	import { parseScan } from '$lib/qr';
	import { devicesInCharge, getDeviceByCode } from '$lib/local/store';
	import StatusBadge from '$lib/components/StatusBadge.svelte';

	let cargo = $state<Awaited<ReturnType<typeof devicesInCharge>> | null>(null);
	$effect(() => {
		if (auth.user) devicesInCharge(auth.user.id).then((r) => (cargo = r));
	});

	let code = $state('');
	let notFound = $state<string | null>(null);

	async function onSubmit(e: SubmitEvent) {
		e.preventDefault();
		const buscado = parseScan(code)?.code ?? code.trim();
		if (!buscado) return;
		const device = await getDeviceByCode(buscado);
		if (device) await goto(`${base}/devices/${device.id}`);
		else notFound = buscado;
	}
</script>

<svelte:head>
	<title>Cesión de equipos · Inventario EDUmind</title>
</svelte:head>

<div class="mx-auto max-w-xl">
	<div class="mb-6">
		<h1 class="text-2xl font-bold text-slate-900">Cesión de equipos</h1>
		<p class="text-slate-600">Hola, {auth.user?.name}. Busca un equipo por su etiqueta.</p>
	</div>

	{#if notFound}
		<p class="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800" role="alert">
			No hay ningún equipo con el código <strong class="font-mono">{notFound}</strong>.
		</p>
	{/if}

	<section class="card p-6">
		<form class="flex gap-2" onsubmit={onSubmit}>
			<input class="input font-mono" bind:value={code} placeholder="Código del equipo (ej. POR-0001)" aria-label="Código del equipo" />
			<button class="btn-primary shrink-0" type="submit">Buscar</button>
		</form>
		<a class="btn-secondary mt-3 w-full" href="{base}/scan">Escanear la etiqueta con la cámara</a>
	</section>

	{#snippet lista(devices: NonNullable<typeof cargo>['own'])}
		<ul class="divide-y divide-slate-100">
			{#each devices as d (d.id)}
				<li class="flex items-center justify-between gap-3 px-5 py-3">
					<a href="{base}/devices/{d.id}" class="min-w-0 hover:underline">
						<span class="font-mono font-semibold text-brand-700">{d.code}</span>
						<span class="text-slate-700"> · {d.name || d.model || d.category_name || 'Equipo'}</span>
					</a>
					<StatusBadge status={d.status} />
				</li>
			{/each}
		</ul>
	{/snippet}

	{#if cargo}
		<section class="card mt-4 overflow-hidden">
			<header class="border-b border-slate-200 px-5 py-4">
				<h2 class="font-semibold text-slate-900">Equipos a tu nombre</h2>
			</header>
			{#if cargo.own.length === 0}
				<p class="px-5 py-6 text-center text-sm text-slate-500">No tienes equipos asignados.</p>
			{:else}
				{@render lista(cargo.own)}
			{/if}
		</section>

		{#each cargo.spaces as { space, devices } (space.id)}
			<section class="card mt-4 overflow-hidden">
				<header class="border-b border-slate-200 px-5 py-4">
					<h2 class="font-semibold text-slate-900">{space.name}</h2>
					<p class="text-sm text-slate-500">
						Eres responsable{space.responsible_role ? ` (${space.responsible_role})` : ''} de este espacio.
					</p>
				</header>
				{#if devices.length === 0}
					<p class="px-5 py-6 text-center text-sm text-slate-500">Sin equipos asignados.</p>
				{:else}
					{@render lista(devices)}
				{/if}
			</section>
		{/each}
	{/if}

	<p class="mt-4 rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600">
		De momento puedes consultar los equipos. La cesión y la devolución con documento firmado llegarán en una
		próxima versión.
	</p>
</div>
