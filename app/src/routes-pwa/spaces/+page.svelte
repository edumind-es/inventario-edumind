<script lang="ts">
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { deleteSpace, listSpaces, saveSpace, type SpaceView } from '$lib/local/store';
	import { listUsers, type LocalUser } from '$lib/local/users';

	let spaces = $state<SpaceView[]>([]);
	let people = $state<LocalUser[]>([]);
	let message = $state<string | null>(null);
	let error = $state<string | null>(null);
	let deleting = $state<SpaceView | null>(null);

	// Formulario: sirve para crear y para editar (editingId = aula que se está cambiando).
	let editingId = $state<number | null>(null);
	let name = $state('');
	let responsibleId = $state('');
	let responsibleRole = $state('');
	let notes = $state('');

	async function refresh() {
		[spaces, people] = await Promise.all([listSpaces(), listUsers()]);
	}
	onMount(refresh);

	function reset() {
		editingId = null;
		name = '';
		responsibleId = '';
		responsibleRole = '';
		notes = '';
	}

	function edit(s: SpaceView) {
		editingId = s.id;
		name = s.name;
		responsibleId = s.responsible_user_id ? String(s.responsible_user_id) : '';
		responsibleRole = s.responsible_role;
		notes = s.notes ?? '';
		error = null;
		message = null;
		document.getElementById('s_name')?.focus();
	}

	async function onSubmit(e: SubmitEvent) {
		e.preventDefault();
		const result = await saveSpace({
			id: editingId ?? undefined,
			name,
			responsible_user_id: responsibleId ? Number(responsibleId) : null,
			responsible_role: responsibleRole,
			notes
		});
		error = result.error ?? null;
		if (result.error) return;
		message = editingId ? 'Aula actualizada.' : 'Aula creada.';
		reset();
		await refresh();
	}

	async function onDelete() {
		if (!deleting) return;
		await deleteSpace(deleting.id);
		message = `«${deleting.name}» eliminada.`;
		if (editingId === deleting.id) reset();
		deleting = null;
		await refresh();
	}
</script>

<svelte:head>
	<title>Aulas · Inventario EDUmind</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<div>
		<h1 class="text-2xl font-bold text-slate-900">Aulas y espacios</h1>
		<p class="text-slate-600">
			Lugares del centro que tienen equipos asignados y una persona que responde de ellos.
		</p>
	</div>

	{#if message}
		<p class="rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700" role="status">{message}</p>
	{/if}

	<section class="card overflow-hidden">
		{#if spaces.length === 0}
			<p class="px-5 py-10 text-center text-sm text-slate-500">Todavía no hay aulas. Crea la primera aquí debajo.</p>
		{:else}
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
						<tr>
							<th class="px-4 py-3 font-semibold">Aula o espacio</th>
							<th class="px-4 py-3 font-semibold">Responsable</th>
							<th class="px-4 py-3 font-semibold">Equipos</th>
							<th class="px-4 py-3 font-semibold">Acciones</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-slate-100">
						{#each spaces as s (s.id)}
							<tr class="hover:bg-slate-50">
								<td class="px-4 py-3">
									<span class="font-medium text-slate-900">{s.name}</span>
									{#if s.notes}<span class="block text-xs text-slate-500">{s.notes}</span>{/if}
								</td>
								<td class="px-4 py-3">
									{#if s.responsible_name}
										<span class="text-slate-800">{s.responsible_name}</span>
									{:else}
										<span class="font-medium text-amber-700">Sin responsable</span>
									{/if}
									{#if s.responsible_role}<span class="block text-xs text-slate-500">{s.responsible_role}</span>{/if}
								</td>
								<td class="px-4 py-3">
									<a class="font-medium text-brand-700 hover:underline" href="{base}/devices?assigned=s:{s.id}">
										{s.device_count} equipo(s)
									</a>
								</td>
								<td class="px-4 py-3">
									<div class="flex gap-2">
										<button class="btn-secondary px-3 py-1.5" onclick={() => edit(s)}>Editar</button>
										<button class="btn-secondary px-3 py-1.5" onclick={() => (deleting = s)}>Eliminar</button>
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>

	<section class="card p-6">
		<h2 class="mb-4 font-semibold text-slate-900">{editingId ? 'Editar aula' : 'Nueva aula'}</h2>
		{#if error}
			<p class="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>
		{/if}
		<form class="grid gap-4 sm:grid-cols-2" onsubmit={onSubmit}>
			<div>
				<label class="label" for="s_name">Nombre *</label>
				<input class="input" id="s_name" bind:value={name} required placeholder="Aula 3.º B, Biblioteca, Sala TIC…" />
			</div>
			<div>
				<label class="label" for="s_resp">Responsable</label>
				<select class="input" id="s_resp" bind:value={responsibleId}>
					<option value="">Sin responsable</option>
					{#each people as u (u.id)}
						<option value={String(u.id)}>{u.name}{u.active ? '' : ' (desactivado)'}</option>
					{/each}
				</select>
			</div>
			<div>
				<label class="label" for="s_role">En calidad de</label>
				<input class="input" id="s_role" bind:value={responsibleRole} placeholder="Tutoría, coordinación TIC, dirección…" />
			</div>
			<div>
				<label class="label" for="s_notes">Notas</label>
				<input class="input" id="s_notes" bind:value={notes} placeholder="Planta, edificio…" />
			</div>
			<div class="flex gap-2 sm:col-span-2">
				<button class="btn-primary" type="submit">{editingId ? 'Guardar cambios' : 'Crear aula'}</button>
				{#if editingId}
					<button class="btn-secondary" type="button" onclick={reset}>Cancelar</button>
				{/if}
			</div>
		</form>
		<p class="mt-3 text-xs text-slate-500">
			Los equipos se asignan a un aula desde la ficha de cada equipo («Editar» → «Asignado a»).
		</p>
	</section>
</div>

{#if deleting}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
		<div class="card w-full max-w-md p-6">
			<h2 class="text-lg font-bold text-slate-900">Eliminar «{deleting.name}»</h2>
			<p class="mt-2 text-slate-600">
				{#if deleting.device_count > 0}
					Sus {deleting.device_count} equipo(s) no se borran: quedan sin asignar.
				{:else}
					No tiene equipos asignados.
				{/if}
				No se puede deshacer.
			</p>
			<div class="mt-6 flex justify-end gap-2">
				<button class="btn-secondary" onclick={() => (deleting = null)}>Cancelar</button>
				<button class="btn-danger" onclick={onDelete}>Sí, eliminar</button>
			</div>
		</div>
	</div>
{/if}
