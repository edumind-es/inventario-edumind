<script lang="ts">
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import { auth } from '$lib/local/auth.svelte';
	import { parseScan } from '$lib/qr';
	import { devicesInCharge, getDeviceByCode } from '$lib/local/store';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatDate, isOverdue } from '$lib/format';
	import { LOAN_STATUS_NAME, listLoans, loanNumber, type Loan } from '$lib/local/loans';

	let cargo = $state<Awaited<ReturnType<typeof devicesInCharge>> | null>(null);
	// Administración ve todas las cesiones en curso; cada docente, las suyas.
	const esAdmin = $derived(auth.user?.role === 'admin' && auth.portal === 'admin');
	let loans = $state.raw<Loan[] | null>(null);
	// Historial, solo para administración: incluye las cesiones de equipos ya eliminados,
	// que no tienen ficha desde la que abrirlas.
	let devueltas = $state.raw<Loan[]>([]);
	$effect(() => {
		if (!auth.user) return;
		devicesInCharge(auth.user.id).then((r) => (cargo = r));
		if (esAdmin) {
			listLoans().then((r) => {
				loans = r.filter((l) => l.status !== 'cerrada');
				devueltas = r.filter((l) => l.status === 'cerrada');
			});
		} else {
			devueltas = [];
			listLoans({ enCurso: true, userId: auth.user.id }).then((r) => (loans = r));
		}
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
		<p class="text-slate-600">Hola, {auth.user?.name}. Busca un equipo por su etiqueta para solicitarlo o devolverlo.</p>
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

	{#if loans}
		<section class="card mt-4 overflow-hidden" data-seccion="cesiones">
			<header class="border-b border-slate-200 px-5 py-4">
				<h2 class="font-semibold text-slate-900">{esAdmin ? 'Cesiones en curso' : 'Tus cesiones'}</h2>
			</header>
			{#if loans.length === 0}
				<p class="px-5 py-6 text-center text-sm text-slate-500">
					No hay cesiones en curso. Busca un equipo para solicitar una.
				</p>
			{:else}
				<ul class="divide-y divide-slate-100">
					{#each loans as l (l.id)}
						<li class="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
							<a href="{base}/cesion/{l.id}" class="min-w-0 hover:underline">
								<span class="font-mono font-semibold text-brand-700">{loanNumber(l.id)}</span>
								<span class="text-slate-700"> · {l.device_code} · {l.device_label}</span>
								{#if esAdmin}<span class="text-slate-500"> · {l.borrower_name}</span>{/if}
								{#if l.due_at && l.status === 'abierta'}
									<span class="block text-xs {isOverdue(l.due_at, null) ? 'font-semibold text-red-700' : 'text-slate-500'}">
										Devolución prevista: {formatDate(l.due_at)}{isOverdue(l.due_at, null) ? ' · fuera de plazo' : ''}
									</span>
								{/if}
							</a>
							<span class="badge {l.status === 'pendiente' ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-800'}">
								{LOAN_STATUS_NAME[l.status]}
							</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}

	{#if esAdmin && devueltas.length > 0}
		<details class="card mt-4 overflow-hidden" data-seccion="devueltas">
			<summary class="cursor-pointer px-5 py-4 font-semibold text-slate-900">
				Cesiones devueltas ({devueltas.length})
			</summary>
			<ul class="divide-y divide-slate-100 border-t border-slate-200">
				{#each devueltas as l (l.id)}
					<li class="px-5 py-3">
						<a href="{base}/cesion/{l.id}" class="hover:underline">
							<span class="font-mono font-semibold text-brand-700">{loanNumber(l.id)}</span>
							<span class="text-slate-700"> · {l.device_code} · {l.device_label}</span>
							<span class="text-slate-500"> · {l.borrower_name}</span>
							<span class="block text-xs text-slate-500">{formatDate(l.checkout_at)} → {formatDate(l.returned_at)}</span>
						</a>
					</li>
				{/each}
			</ul>
		</details>
	{/if}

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

</div>
