<script lang="ts">
	import { onMount } from 'svelte';
	import { formatDateTime } from '$lib/format';
	import { initAuth } from '$lib/local/auth.svelte';
	import { center, loadCenter } from '$lib/local/center.svelte';
	import {
		addCategory,
		checkBackup,
		deleteCategory,
		exportBackup,
		getSetting,
		listCategoriesWithCount,
		restoreBackup,
		setSetting,
		type Backup,
		type CategoryCount
	} from '$lib/local/store';

	let centerName = $state('');
	let categories = $state<CategoryCount[]>([]);
	let lastBackup = $state('');
	let message = $state<string | null>(null);
	let catError = $state<string | null>(null);
	let backupError = $state<string | null>(null);

	// Categoría nueva
	let code = $state('');
	let name = $state('');
	let color = $state('#0f766e');

	// Copia pendiente de confirmar antes de sustituir los datos. `$state.raw`: sus filas
	// deben seguir siendo objetos normales, porque IndexedDB no sabe guardar los proxies de Svelte.
	let pending = $state.raw<{ backup: Backup; fileName: string } | null>(null);

	async function refresh() {
		[categories, lastBackup] = await Promise.all([listCategoriesWithCount(), getSetting('last_backup_at')]);
	}

	onMount(async () => {
		centerName = await getSetting('center_name', 'Centro Educativo');
		await refresh();
	});

	async function saveCenter(e: SubmitEvent) {
		e.preventDefault();
		await setSetting('center_name', centerName.trim() || 'Centro Educativo');
		await loadCenter();
		centerName = center.name;
		message = 'Nombre del centro guardado.';
	}

	async function onAddCategory(e: SubmitEvent) {
		e.preventDefault();
		const result = await addCategory({ code, name, color });
		catError = result.error ?? null;
		if (result.error) return;
		code = '';
		name = '';
		message = 'Categoría añadida.';
		await refresh();
	}

	async function onDeleteCategory(id: number) {
		const result = await deleteCategory(id);
		catError = result.error ?? null;
		if (!result.error) message = 'Categoría eliminada.';
		await refresh();
	}

	/* --------------------------- Copia de seguridad --------------------------- */
	async function download() {
		const backup = await exportBackup();
		const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `inventario-edumind-${backup.exported_at.slice(0, 10)}.json`;
		a.click();
		URL.revokeObjectURL(url);
		message = `Copia descargada con ${backup.devices.length} equipo(s). Guárdala fuera de este equipo (USB, carpeta del centro).`;
		await refresh();
	}

	async function onFile(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // permite volver a elegir el mismo archivo
		backupError = null;
		pending = null;
		if (!file) return;
		try {
			const check = checkBackup(JSON.parse(await file.text()));
			if (check.error) backupError = check.error;
			else pending = { backup: check.backup!, fileName: file.name };
		} catch {
			backupError = 'No se pudo leer el archivo: no es una copia válida.';
		}
	}

	async function restore() {
		if (!pending) return;
		const n = pending.backup.devices.length;
		try {
			await restoreBackup(pending.backup);
		} catch (e) {
			// La transacción se anula entera: el inventario queda como estaba.
			console.error(e);
			backupError = 'No se pudo restaurar la copia. El inventario actual no se ha modificado.';
			pending = null;
			return;
		}
		pending = null;
		await loadCenter();
		centerName = center.name;
		await refresh();
		message = `Copia restaurada: ${n} equipo(s).`;
		// Si la copia traía otros usuarios, puede que haya que volver a identificarse.
		await initAuth();
	}
</script>

<svelte:head>
	<title>Ajustes y copia · Inventario EDUmind</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<div>
		<h1 class="text-2xl font-bold text-slate-900">Ajustes y copia de seguridad</h1>
		<p class="text-slate-600">Todo lo que ves aquí se guarda solo en este navegador.</p>
	</div>

	{#if message}
		<p class="rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700" role="status">{message}</p>
	{/if}

	<section class="card p-6">
		<h2 class="mb-1 font-semibold text-slate-900">Copia de seguridad</h2>
		<p class="text-sm text-slate-600">
			Descarga un archivo con todo el inventario y guárdalo fuera de este equipo. Sirve para recuperar los datos
			si se borran del navegador y para llevar el inventario a otro ordenador.
		</p>
		<p class="mt-2 text-sm {lastBackup ? 'text-slate-500' : 'font-medium text-amber-700'}">
			{lastBackup ? `Última copia descargada: ${formatDateTime(lastBackup)}.` : 'Todavía no has descargado ninguna copia.'}
		</p>
		<div class="mt-4 flex flex-wrap items-center gap-3">
			<button class="btn-primary" onclick={download}>Descargar copia</button>
			<label class="btn-secondary">
				Restaurar desde archivo…
				<input class="sr-only" type="file" accept="application/json,.json" onchange={onFile} />
			</label>
		</div>
		{#if backupError}
			<p class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{backupError}</p>
		{/if}
		{#if pending}
			<div class="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
				<p>
					<strong>{pending.fileName}</strong> contiene {pending.backup.devices.length} equipo(s),
					{pending.backup.categories.length} categoría(s){pending.backup.users
						? ` y ${pending.backup.users.length} usuario(s)`
						: ''}, guardados el {formatDateTime(pending.backup.exported_at)}.
				</p>
				<p class="mt-1 font-medium">
					Al restaurar se sustituye TODO el inventario actual de este navegador{pending.backup.users
						? ', incluidos los usuarios y sus contraseñas'
						: ''}. No se puede deshacer.
				</p>
				<div class="mt-3 flex gap-2">
					<button class="btn-danger" onclick={restore}>Sí, sustituir por esta copia</button>
					<button class="btn-secondary" onclick={() => (pending = null)}>Cancelar</button>
				</div>
			</div>
		{/if}
	</section>

	<section class="card p-6">
		<h2 class="mb-4 font-semibold text-slate-900">Centro</h2>
		<form class="flex flex-wrap items-end gap-3" onsubmit={saveCenter}>
			<div class="min-w-[220px] flex-1">
				<label class="label" for="center_name">Nombre del centro</label>
				<input class="input" id="center_name" bind:value={centerName} />
			</div>
			<button class="btn-primary" type="submit">Guardar</button>
		</form>
	</section>

	<section class="card p-6">
		<h2 class="mb-4 font-semibold text-slate-900">Categorías</h2>
		{#if catError}
			<p class="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{catError}</p>
		{/if}
		<ul class="divide-y divide-slate-100">
			{#each categories as c (c.id)}
				<li class="flex items-center justify-between gap-3 py-2">
					<div class="flex min-w-0 items-center gap-3">
						<span class="h-3 w-3 shrink-0 rounded-full" style="background:{c.color}"></span>
						<span class="font-mono text-sm font-semibold text-slate-700">{c.code}</span>
						<span class="truncate text-slate-800">{c.name}</span>
						<span class="shrink-0 text-xs text-slate-400">{c.device_count} equipo(s)</span>
					</div>
					<button
						class="btn-secondary px-3 py-1.5"
						disabled={c.device_count > 0}
						title={c.device_count > 0 ? 'Tiene equipos: no se puede eliminar' : 'Eliminar categoría'}
						onclick={() => onDeleteCategory(c.id)}
					>
						Eliminar
					</button>
				</li>
			{/each}
		</ul>
		<form class="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4" onsubmit={onAddCategory}>
			<div class="w-28">
				<label class="label" for="cat_code">Código</label>
				<input class="input font-mono uppercase" id="cat_code" bind:value={code} maxlength="5" placeholder="CAM" required />
			</div>
			<div class="min-w-[180px] flex-1">
				<label class="label" for="cat_name">Nombre</label>
				<input class="input" id="cat_name" bind:value={name} placeholder="Cámara" required />
			</div>
			<div>
				<label class="label" for="cat_color">Color</label>
				<input class="h-10 w-14 cursor-pointer rounded-lg border border-slate-300" id="cat_color" type="color" bind:value={color} />
			</div>
			<button class="btn-primary" type="submit">Añadir</button>
		</form>
	</section>
</div>
