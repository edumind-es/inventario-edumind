<script lang="ts">
	import type { Category, Device } from '$lib/types';
	import { base } from '$app/paths';
	import { parseLabel } from '$lib/label-parse';
	import SerialScanner from './SerialScanner.svelte';

	/** Destino al que se puede asignar un equipo (edición PWA): un docente o un aula. */
	type Assignee = { value: string; label: string; group: string };

	let {
		categories,
		device = null,
		values = null,
		error = null,
		submitLabel = 'Guardar',
		onsave = null,
		assignees = null,
		assigned = ''
	}: {
		categories: Category[];
		device?: Device | null;
		values?: Record<string, string> | null;
		error?: string | null;
		submitLabel?: string;
		/** Edición PWA: recibe el formulario en vez de enviarlo al servidor. */
		onsave?: ((form: FormData) => void) | null;
		/** Edición PWA: docentes y aulas a los que se puede asignar el equipo. Sin esto no se muestra el campo. */
		assignees?: Assignee[] | null;
		/** Asignación actual, con el formato de `Assignee.value` («u:3», «s:2» o vacío). */
		assigned?: string;
	} = $props();

	// Valor del campo: lo que envió el formulario (si falló), si no el equipo, si no el alternativo.
	const v = (k: string, alt = ''): string =>
		values?.[k] ?? (device?.[k as keyof Device] != null ? String(device[k as keyof Device]) : alt);

	// Estado propio en los campos que el escáner o el texto de la etiqueta pueden rellenar.
	let serial = $state(v('serial'));
	let brand = $state(v('brand'));
	let model = $state(v('model'));
	let notes = $state(v('notes'));

	const grupos = $derived([...new Set((assignees ?? []).map((a) => a.group))]);

	/* ------------------------- Texto de la etiqueta ------------------------- */
	let labelText = $state('');
	let labelInfo = $state<string | null>(null);

	function fillFromLabel() {
		const d = parseLabel(labelText);
		const hechos: string[] = [];
		if (d.serial) {
			serial = d.serial;
			hechos.push(`nº de serie ${d.serial}`);
		}
		if (d.brand) {
			brand = d.brand;
			hechos.push(`marca ${d.brand}`);
		}
		if (d.model) {
			model = d.model;
			hechos.push(`modelo ${d.model}`);
		}
		if (d.productId && !notes.includes(d.productId)) {
			notes = (notes.trim() ? notes.trim() + '\n' : '') + `Ref. producto: ${d.productId}`;
			hechos.push(`referencia ${d.productId} (en notas)`);
		}
		labelInfo = hechos.length
			? `Rellenado: ${hechos.join(', ')}. Compruébalo con la etiqueta antes de guardar.`
			: 'No he reconocido ningún dato. Revisa que el texto incluya «SN», «S/N» o «Nº de serie».';
	}

	function onsubmit(e: SubmitEvent) {
		if (!onsave) return; // edición con servidor: envío normal
		e.preventDefault();
		onsave(new FormData(e.currentTarget as HTMLFormElement));
	}
</script>

<form method="POST" class="card space-y-5 p-6" {onsubmit}>
	{#if error}
		<p class="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert">{error}</p>
	{/if}

	<div class="grid gap-5 sm:grid-cols-2">
		<div>
			<label class="label" for="category_id">Categoría / tipología *</label>
			<select class="input" id="category_id" name="category_id" required>
				<option value="">Selecciona…</option>
				{#each categories as c (c.id)}
					<option value={c.id} selected={String(c.id) === v('category_id')}>{c.name} ({c.code})</option>
				{/each}
			</select>
		</div>
		<div>
			<label class="label" for="code">Código del equipo</label>
			<input
				class="input font-mono"
				id="code"
				name="code"
				value={v('code')}
				placeholder="Se genera automáticamente (ej. POR-0001)"
			/>
			<p class="mt-1 text-xs text-slate-500">Déjalo vacío para autogenerar según la categoría.</p>
		</div>
	</div>

	<div>
		<label class="label" for="name">Nombre / descripción</label>
		<input class="input" id="name" name="name" value={v('name')} placeholder="Portátil aula 3B" />
	</div>

	<div class="grid gap-5 sm:grid-cols-3">
		<div>
			<label class="label" for="brand">Marca</label>
			<input class="input" id="brand" name="brand" bind:value={brand} />
		</div>
		<div>
			<label class="label" for="model">Modelo</label>
			<input class="input" id="model" name="model" bind:value={model} />
		</div>
		<div>
			<label class="label" for="serial">Nº de serie</label>
			<input class="input font-mono" id="serial" name="serial" bind:value={serial} />
		</div>
	</div>

	<!-- Lectura del número de serie con la cámara (código de barras de la pegatina) -->
	<div class="flex flex-wrap items-center gap-x-3">
		<SerialScanner onpick={(code) => (serial = code)} />
		<p class="text-xs text-slate-500">Lee el código de barras, QR o DataMatrix de la pegatina y copia el nº de serie al campo.</p>
	</div>

	<!-- Texto de la etiqueta: para grabados que la cámara no lee como código (p. ej. HP) -->
	<details class="rounded-lg border border-slate-200 p-3">
		<summary class="cursor-pointer text-sm font-medium text-slate-700">
			¿La etiqueta no tiene código legible? Usa su texto
		</summary>
		<p class="mt-2 text-xs text-slate-500">
			Toca el recuadro y elige <strong>«Escanear texto»</strong> (iPad, iPhone y muchos Android lo ofrecen en el
			teclado) apuntando a la etiqueta; o escribe o pega las líneas. Ejemplo: «SN# 5CD2280NB4», «ProdID
			6Q8B3ES#ABE», «HP EliteBook 650 G9».
		</p>
		<textarea
			class="input mt-2 font-mono"
			rows="3"
			bind:value={labelText}
			aria-label="Texto de la etiqueta"
			placeholder="SN# …"
			autocapitalize="characters"
			spellcheck="false"
		></textarea>
		<button class="btn-secondary mt-2" type="button" disabled={!labelText.trim()} onclick={fillFromLabel}>
			Rellenar con este texto
		</button>
		{#if labelInfo}
			<p class="mt-2 text-sm text-slate-700" role="status">{labelInfo}</p>
		{/if}
	</details>

	<div class="grid gap-5 sm:grid-cols-2">
		<div>
			<label class="label" for="location">Ubicación habitual</label>
			<input class="input" id="location" name="location" value={v('location')} placeholder="Aula TIC" />
		</div>
		<div>
			<label class="label" for="status">Estado</label>
			{#if device?.status === 'prestado'}
				<!-- Prestado: se enseña tal cual y sin poder cambiarlo; al guardar se conserva. -->
				<select class="input" id="status" disabled>
					<option selected>Prestado</option>
				</select>
			{:else}
				<select class="input" id="status" name="status">
					{#each ['disponible', 'mantenimiento', 'baja'] as s (s)}
						<option value={s} selected={v('status', 'disponible') === s}>
							{s === 'disponible' ? 'Disponible' : s === 'mantenimiento' ? 'Mantenimiento' : 'De baja'}
						</option>
					{/each}
				</select>
			{/if}
			<p class="mt-1 text-xs text-slate-500">
				El estado «Prestado» se gestiona desde {onsave ? '«Cesión de equipos»' : '«Préstamos»'}.
			</p>
		</div>
	</div>

	{#if assignees}
		<div>
			<label class="label" for="assigned">Asignado a</label>
			<select class="input" id="assigned" name="assigned" value={values?.assigned ?? assigned}>
				<option value="">Nadie (equipo de uso común)</option>
				{#each grupos as g (g)}
					<optgroup label={g}>
						{#each assignees.filter((a) => a.group === g) as a (a.value)}
							<option value={a.value}>{a.label}</option>
						{/each}
					</optgroup>
				{/each}
			</select>
			<p class="mt-1 text-xs text-slate-500">Docente o aula que lo tiene de forma habitual. No es un préstamo.</p>
		</div>
	{/if}

	<div>
		<label class="label" for="notes">Notas</label>
		<textarea class="input" id="notes" name="notes" rows="3" bind:value={notes}></textarea>
	</div>

	<div class="flex gap-2">
		<button class="btn-primary" type="submit">{submitLabel}</button>
		<a class="btn-secondary" href="{base}/devices">Cancelar</a>
	</div>
</form>
