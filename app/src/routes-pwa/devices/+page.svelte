<script lang="ts">
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import StatusBadge, { DEVICE_STATUS_LABEL } from '$lib/components/StatusBadge.svelte';
	import { listAssignees, listCategories, listDevices, type Assignee, type LocalDeviceView } from '$lib/local/store';
	import { memoria } from '$lib/local/memoria.svelte';
	import type { Category, DeviceStatus } from '$lib/types';

	const statuses: DeviceStatus[] = ['disponible', 'prestado', 'mantenimiento', 'baja'];

	// Estado, categoría y asignación viven en la dirección (?status=…&cat=…&assigned=…), para
	// poder enlazarlos. El texto buscado NO: puede ser un nombre (ver $lib/local/memoria.svelte.ts).
	const filters = $derived({
		search: memoria.busqueda,
		status: page.url.searchParams.get('status') ?? '',
		categoryId: page.url.searchParams.get('cat') ?? '',
		assigned: page.url.searchParams.get('assigned') ?? ''
	});

	// Con algún filtro puesto, el recuento es de lo que coincide, no del inventario entero.
	const hayFiltro = $derived(Boolean(filters.search || filters.status || filters.categoryId || filters.assigned));

	let devices = $state<LocalDeviceView[] | null>(null);
	let categories = $state<Category[]>([]);
	let assignees = $state<Assignee[]>([]);
	const grupos = $derived([...new Set(assignees.map((a) => a.group))]);

	// Lo que hay escrito en el buscador; solo se aplica al pulsar «Filtrar».
	let escrito = $state(memoria.busqueda);
	function buscar(texto: string) {
		escrito = texto;
		memoria.busqueda = texto.trim();
	}

	/** Dirección del listado con estos filtros, sin los vacíos y nunca con el texto buscado. */
	function direccion(params: URLSearchParams): string {
		const limpios = new URLSearchParams([...params].filter(([k, v]) => k !== 'q' && v));
		return `${base}/devices${limpios.size ? `?${limpios}` : ''}`;
	}

	function onFiltrar(e: SubmitEvent) {
		e.preventDefault();
		buscar(escrito);
		const datos = new FormData(e.currentTarget as HTMLFormElement);
		const destino = direccion(new URLSearchParams([...datos].map(([k, v]) => [k, String(v)])));
		if (destino !== page.url.pathname + page.url.search) goto(destino, { keepFocus: true, noScroll: true });
	}

	// Direcciones guardadas de versiones anteriores (?q=…): se usa el texto y se quita de la dirección.
	$effect(() => {
		const antiguo = page.url.searchParams.get('q');
		if (antiguo === null) return;
		buscar(antiguo);
		goto(direccion(page.url.searchParams), { replaceState: true, keepFocus: true, noScroll: true });
	});

	// Al llegar por un enlace (menú, Panel, Aulas, «Limpiar») el listado empieza sin búsqueda;
	// al volver atrás, por ejemplo desde una ficha, se conserva.
	afterNavigate(({ type, from, to }) => {
		if (type === 'link' || (type === 'goto' && from?.route.id !== to?.route.id)) buscar('');
	});

	$effect(() => {
		const f = filters;
		let vigente = true; // evita que una consulta anterior pise a la última
		listDevices({
			search: f.search || undefined,
			status: f.status || undefined,
			categoryId: f.categoryId ? Number(f.categoryId) : undefined
		}).then((rows) => {
			if (!vigente) return;
			// «Asignado a»: una persona o aula concreta, o «ninguno» para los de uso común.
			devices = !f.assigned ? rows : rows.filter((d) => (f.assigned === 'ninguno' ? !d.assigned : d.assigned === f.assigned));
		});
		return () => (vigente = false);
	});
	$effect(() => {
		listCategories().then((rows) => (categories = rows));
		listAssignees().then((rows) => (assignees = rows));
	});
</script>

<svelte:head>
	<title>Equipos · Inventario EDUmind</title>
</svelte:head>

<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
	<div>
		<h1 class="text-2xl font-bold text-slate-900">Equipos</h1>
		<p class="text-slate-600">{devices ? `${devices.length} equipo(s) ${hayFiltro ? 'con estos filtros' : 'en el inventario'}.` : 'Cargando…'}</p>
	</div>
	<a class="btn-primary" href="{base}/devices/new">Nuevo equipo</a>
</div>

<form class="card mb-4 flex flex-wrap items-end gap-3 p-4" onsubmit={onFiltrar}>
	<div class="min-w-[220px] flex-1">
		<label class="label" for="q">Buscar</label>
		<!-- Sin `name` ni autocompletado: el navegador no debe recordar lo buscado -->
		<input
			class="input"
			id="q"
			autocomplete="off"
			bind:value={escrito}
			placeholder="Código, nombre, marca, modelo o nº de serie"
		/>
	</div>
	<div>
		<label class="label" for="status">Estado</label>
		<select class="input" id="status" name="status" value={filters.status}>
			<option value="">Todos</option>
			{#each statuses as s (s)}
				<option value={s}>{DEVICE_STATUS_LABEL[s]}</option>
			{/each}
		</select>
	</div>
	<div>
		<label class="label" for="cat">Categoría</label>
		<select class="input" id="cat" name="cat" value={filters.categoryId}>
			<option value="">Todas</option>
			{#each categories as c (c.id)}
				<option value={String(c.id)}>{c.name}</option>
			{/each}
		</select>
	</div>
	<div>
		<label class="label" for="assigned">Asignado a</label>
		<select class="input" id="assigned" name="assigned" value={filters.assigned}>
			<option value="">Todos</option>
			<option value="ninguno">Nadie (uso común)</option>
			{#each grupos as g (g)}
				<optgroup label={g}>
					{#each assignees.filter((a) => a.group === g) as a (a.value)}
						<option value={a.value}>{a.label}</option>
					{/each}
				</optgroup>
			{/each}
		</select>
	</div>
	<div class="flex gap-2">
		<button class="btn-primary" type="submit">Filtrar</button>
		<a class="btn-secondary" href="{base}/devices">Limpiar</a>
	</div>
</form>

<div class="card overflow-hidden">
	{#if !devices}
		<p class="px-5 py-16 text-center text-slate-500">Cargando…</p>
	{:else if devices.length === 0}
		<div class="px-5 py-16 text-center">
			<p class="text-slate-500">No hay equipos que coincidan.</p>
			<a class="btn-primary mt-4" href="{base}/devices/new">Añadir un equipo</a>
		</div>
	{:else}
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
					<tr>
						<th class="px-4 py-3 font-semibold">Código</th>
						<th class="px-4 py-3 font-semibold">Equipo</th>
						<th class="px-4 py-3 font-semibold">Categoría</th>
						<th class="px-4 py-3 font-semibold">Nº de serie</th>
						<th class="px-4 py-3 font-semibold">Asignado a</th>
						<th class="px-4 py-3 font-semibold">Estado</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100">
					{#each devices as d (d.id)}
						<tr class="hover:bg-slate-50">
							<td class="px-4 py-3">
								<a href="{base}/devices/{d.id}" class="font-mono font-semibold text-brand-700 hover:underline">{d.code}</a>
							</td>
							<td class="px-4 py-3">
								<a href="{base}/devices/{d.id}" class="text-slate-900 hover:underline">{d.name || d.model || '—'}</a>
								{#if d.brand}
									<span class="block text-xs text-slate-400">{d.brand}</span>
								{/if}
							</td>
							<td class="px-4 py-3">
								{#if d.category_name}
									<span class="badge" style="background:{d.category_color}1a; color:{d.category_color}">
										{d.category_name}
									</span>
								{:else}
									<span class="text-slate-400">—</span>
								{/if}
							</td>
							<td class="px-4 py-3 font-mono text-slate-600">{d.serial || '—'}</td>
							<td class="px-4 py-3 text-slate-600">
								{d.assigned_label || '—'}
								{#if d.location}<span class="block text-xs text-slate-400">{d.location}</span>{/if}
							</td>
							<td class="px-4 py-3"><StatusBadge status={d.status} /></td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
