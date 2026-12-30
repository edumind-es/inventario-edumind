<script lang="ts">
	import { onMount, onDestroy, tick } from 'svelte';
	import { base } from '$app/paths';
	import QrCamera from '$lib/components/QrCamera.svelte';
	import { formatDateTime } from '$lib/format';
	import { auth, initAuth, loginWithCard, loginWithPassword, type Portal } from '$lib/local/auth.svelte';
	import { center, loadCenter } from '$lib/local/center.svelte';
	import { backupSummary, readBackupFile, type Backup } from '$lib/local/store';
	import { adminsInBackup, isCard, restoreWithNewAdminPassword, type BackupAdmin } from '$lib/local/users';

	// Portal elegido; null = todavía en la pantalla de las dos entradas.
	let portal = $state<Portal | null>(null);
	let username = $state('');
	let password = $state('');
	let error = $state<string | null>(null);
	let busy = $state(false);

	const PORTALES: { id: Portal; title: string; text: string; icon: string }[] = [
		{
			id: 'cesion',
			title: 'Cesión de equipos',
			text: 'Para docentes: recoger y devolver equipos.',
			icon: 'M8 7V3m8 4V3M4 11h16M5 7h14a1 1 0 011 1v11a1 1 0 01-1 1H5a1 1 0 01-1-1V8a1 1 0 011-1z'
		},
		{
			id: 'admin',
			title: 'Administración',
			text: 'Alta y modificación del inventario, usuarios y copias.',
			icon: 'M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2M7 8h.01M7 16h.01'
		}
	];

	function choose(p: Portal | null) {
		portal = p;
		error = null;
		password = '';
		auth.notice = null;
	}

	// Si la identificación es correcta, el layout lleva al menú del perfil.
	async function entrar(intento: () => Promise<string | null>) {
		if (busy) return;
		busy = true;
		try {
			error = await intento();
		} finally {
			busy = false;
		}
	}

	function onSubmit(e: SubmitEvent) {
		e.preventDefault();
		entrar(() => loginWithPassword(username, password, portal!));
	}

	function onCard(raw: string) {
		if (!portal) return;
		if (!isCard(raw)) {
			error = 'Ese código no es una tarjeta de acceso.';
			return;
		}
		entrar(() => loginWithCard(raw, portal!));
	}

	// Un lector USB «teclea» el contenido de la tarjeta muy rápido y termina en Enter.
	let usbBuffer = '';
	let usbTimer: ReturnType<typeof setTimeout> | null = null;
	function onKeydown(e: KeyboardEvent) {
		const target = e.target as HTMLElement | null;
		if (!portal || (target && target.tagName === 'INPUT')) return;
		if (e.key === 'Enter') {
			if (usbBuffer.length >= 8) onCard(usbBuffer);
			usbBuffer = '';
			return;
		}
		if (e.key.length === 1) {
			usbBuffer += e.key;
			if (usbTimer) clearTimeout(usbTimer);
			usbTimer = setTimeout(() => (usbBuffer = ''), 300);
		}
	}
	onMount(() => window.addEventListener('keydown', onKeydown));

	/* ------------------ Restaurar una copia (contraseña perdida) ------------------ */
	// Nada se escribe hasta el último botón: cancelar en cualquier paso deja todo como estaba.
	let restaurando = $state(false);
	// `$state.raw`: las filas deben seguir siendo objetos normales para IndexedDB.
	let copia = $state.raw<{ backup: Backup; fileName: string; admins: BackupAdmin[] } | null>(null);
	let adminId = $state<number | null>(null);
	let clave = $state('');
	let clave2 = $state('');
	let entendido = $state(false);
	let errorCopia = $state<string | null>(null);
	let tituloRestaurar = $state<HTMLElement | null>(null);
	let botonRestaurar = $state<HTMLElement | null>(null);

	function limpiarCopia() {
		copia = null;
		adminId = null;
		clave = '';
		clave2 = '';
		entendido = false;
		errorCopia = null;
	}

	async function abrirRestaurar() {
		limpiarCopia();
		auth.notice = null;
		restaurando = true;
		await tick();
		tituloRestaurar?.focus();
	}

	async function cancelarRestaurar() {
		limpiarCopia();
		restaurando = false;
		await tick();
		botonRestaurar?.focus();
	}

	async function onArchivo(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		limpiarCopia();
		if (!file) return;
		const check = await readBackupFile(file);
		if (check.error) {
			errorCopia = check.error;
			input.value = '';
			return;
		}
		const admins = adminsInBackup(check.backup!);
		if (!admins.length) {
			// Copias antiguas sin usuarios: no traen ninguna cuenta a la que dar contraseña.
			errorCopia =
				'Esta copia es anterior a los usuarios y no trae ninguna cuenta de administración, así que no sirve para recuperar el acceso. Usa una copia más reciente.';
			input.value = '';
			return;
		}
		copia = { backup: check.backup!, fileName: file.name, admins };
		adminId = admins[0].id;
	}

	async function onRestaurar(e: SubmitEvent) {
		e.preventDefault();
		if (!copia || adminId === null || !entendido || busy) return;
		errorCopia = null;
		if (clave !== clave2) {
			errorCopia = 'Las contraseñas no coinciden.';
			return;
		}
		const admin = copia.admins.find((a) => a.id === adminId)!;
		busy = true;
		try {
			const result = await restoreWithNewAdminPassword(copia.backup, admin.id, clave);
			if (result.error) {
				errorCopia = result.error;
				return;
			}
			const nueva = clave;
			limpiarCopia();
			restaurando = false;
			await loadCenter();
			// Entra en Administración con la contraseña recién creada; el layout lleva al panel.
			await loginWithPassword(admin.username, nueva, 'admin');
			await initAuth();
		} catch (err) {
			// La transacción se anula entera: el inventario queda como estaba.
			console.error(err);
			errorCopia = 'No se pudo restaurar la copia. Los datos de este navegador no se han modificado.';
		} finally {
			busy = false;
		}
	}
	onDestroy(() => window.removeEventListener('keydown', onKeydown));
</script>

<svelte:head>
	<title>Acceso · Inventario EDUmind</title>
</svelte:head>

<div class="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4 py-10">
	<div class="mb-8 text-center">
		<img src="{base}/logo-edumind.png" alt="EDUmind" class="mx-auto h-16 w-16 rounded-2xl object-contain ring-1 ring-slate-200" />
		<h1 class="mt-4 text-2xl font-bold text-slate-900">Inventario EDUmind</h1>
		<p class="mt-1 text-slate-600">{center.name}</p>
	</div>

	{#if auth.notice}
		<p class="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-center text-sm font-medium text-amber-800" role="status">
			{auth.notice}
		</p>
	{/if}

	{#if restaurando}
		<section class="card mx-auto w-full max-w-md p-6" aria-labelledby="titulo-restaurar">
			<h2 class="text-lg font-bold text-slate-900" id="titulo-restaurar" tabindex="-1" bind:this={tituloRestaurar}>
				Restaurar una copia
			</h2>
			<p class="mt-1 text-sm text-slate-600">
				Para cuando se ha perdido la contraseña de administración. Necesitas un archivo de copia de seguridad
				descargado antes desde «Ajustes y copia». Sin ese archivo no hay otra forma de entrar.
			</p>

			{#if errorCopia}
				<p class="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert">{errorCopia}</p>
			{/if}

			<form class="mt-4 space-y-4" onsubmit={onRestaurar}>
				<div>
					<label class="label" for="archivo_copia">Archivo de copia (.json)</label>
					<input class="input" id="archivo_copia" type="file" accept="application/json,.json" onchange={onArchivo} />
				</div>

				{#if copia}
					<div class="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
						<p>
							<strong>{copia.fileName}</strong> contiene {backupSummary(copia.backup)}, guardados el
							{formatDateTime(copia.backup.exported_at)}.
						</p>
						<p class="mt-1 font-medium">
							Al restaurar se sustituyen TODOS los datos actuales de este navegador (equipos, aulas, cesiones,
							usuarios y sus contraseñas) por los de la copia. Lo que no esté en la copia se pierde. No se puede
							deshacer.
						</p>
					</div>

					{#if copia.admins.length > 1}
						<div>
							<label class="label" for="cuenta_admin">Cuenta de administración que vas a usar</label>
							<select class="input" id="cuenta_admin" bind:value={adminId}>
								{#each copia.admins as a (a.id)}
									<option value={a.id}>{a.name} ({a.username})</option>
								{/each}
							</select>
						</div>
					{:else}
						<p class="text-sm text-slate-700">
							Cuenta de administración de la copia: <strong>{copia.admins[0].name}</strong> (usuario
							<strong>{copia.admins[0].username}</strong>).
						</p>
					{/if}

					<div class="grid gap-4 sm:grid-cols-2">
						<div>
							<label class="label" for="clave_nueva">Contraseña nueva *</label>
							<input class="input" id="clave_nueva" type="password" bind:value={clave} required minlength="8" autocomplete="new-password" aria-describedby="ayuda_clave" />
						</div>
						<div>
							<label class="label" for="clave_nueva2">Repítela *</label>
							<input class="input" id="clave_nueva2" type="password" bind:value={clave2} required minlength="8" autocomplete="new-password" />
						</div>
					</div>
					<p class="text-xs text-slate-500" id="ayuda_clave">
						Al menos 8 caracteres. Sustituye a la contraseña que esa cuenta tenía en la copia; las demás cuentas
						y tarjetas quedan como en la copia.
					</p>

					<label class="flex items-start gap-2 text-sm text-slate-800">
						<input class="mt-1" type="checkbox" bind:checked={entendido} required />
						<span>Entiendo que se sustituirán los datos actuales de este navegador por los de la copia.</span>
					</label>
				{/if}

				<div class="flex flex-wrap gap-2">
					{#if copia}
						<button class="btn-danger" type="submit" disabled={busy}>Sustituir y entrar</button>
					{/if}
					<button class="btn-secondary" type="button" onclick={cancelarRestaurar}>Cancelar</button>
				</div>
			</form>
		</section>
	{:else if !portal}
		<p class="mb-4 text-center text-slate-600">¿A dónde quieres entrar?</p>
		<div class="grid gap-4 sm:grid-cols-2">
			{#each PORTALES as p (p.id)}
				<button class="card p-6 text-left transition-shadow hover:shadow-md" onclick={() => choose(p.id)}>
					<svg class="h-9 w-9 text-brand-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d={p.icon}></path>
					</svg>
					<span class="mt-3 block text-lg font-bold text-slate-900">{p.title}</span>
					<span class="mt-1 block text-sm text-slate-600">{p.text}</span>
				</button>
			{/each}
		</div>
		<p class="mt-8 text-center text-sm text-slate-600">
			¿Se ha perdido la contraseña de administración?
			<button class="font-medium text-brand-700 underline hover:no-underline" type="button" bind:this={botonRestaurar} onclick={abrirRestaurar}>
				Restaurar una copia
			</button>
		</p>
	{:else}
		<div class="mx-auto w-full max-w-md">
			<div class="mb-4 flex items-center justify-between">
				<h2 class="text-lg font-bold text-slate-900">{PORTALES.find((p) => p.id === portal)?.title}</h2>
				<button class="text-sm font-medium text-brand-700 hover:underline" onclick={() => choose(null)}>← Cambiar</button>
			</div>

			{#if error}
				<p class="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</p>
			{/if}

			<section class="card p-6">
				<h3 class="font-semibold text-slate-900">Con tu tarjeta</h3>
				<p class="mb-3 text-sm text-slate-600">Muestra el código QR de tu tarjeta a la cámara o pásala por el lector.</p>
				<QrCamera onread={onCard} hint="Apunta al QR de tu tarjeta…" />
			</section>

			<section class="card mt-4 p-6">
				<h3 class="mb-3 font-semibold text-slate-900">Con usuario y contraseña</h3>
				<form class="space-y-4" onsubmit={onSubmit}>
					<div>
						<label class="label" for="username">Usuario</label>
						<input class="input" id="username" bind:value={username} required autocapitalize="none" autocomplete="username" />
					</div>
					<div>
						<label class="label" for="password">Contraseña</label>
						<input class="input" id="password" type="password" bind:value={password} required autocomplete="current-password" />
					</div>
					<button class="btn-primary w-full" type="submit" disabled={busy}>Entrar</button>
				</form>
			</section>
		</div>
	{/if}
</div>
