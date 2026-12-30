<script lang="ts">
	import { base } from '$app/paths';
	import { initAuth, loginWithPassword } from '$lib/local/auth.svelte';
	import { loadCenter } from '$lib/local/center.svelte';
	import { setSetting } from '$lib/local/store';
	import { createUser } from '$lib/local/users';

	let centerName = $state('');
	let name = $state('');
	let username = $state('');
	let password = $state('');
	let password2 = $state('');
	let error = $state<string | null>(null);
	let saving = $state(false);

	async function onsubmit(e: SubmitEvent) {
		e.preventDefault();
		error = null;
		if (password !== password2) {
			error = 'Las contraseñas no coinciden.';
			return;
		}
		saving = true;
		try {
			const result = await createUser({ name, username, role: 'admin', password });
			if (result.error) {
				error = result.error;
				return;
			}
			if (centerName.trim()) await setSetting('center_name', centerName.trim());
			await loadCenter();
			// Entra directamente en Administración; al refrescar el estado, el layout lleva al panel.
			await loginWithPassword(username, password, 'admin');
			await initAuth();
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head>
	<title>Configuración inicial · Inventario EDUmind</title>
</svelte:head>

<div class="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
	<div class="mb-6 text-center">
		<img src="{base}/logo-edumind.png" alt="EDUmind" class="mx-auto h-16 w-16 rounded-2xl object-contain ring-1 ring-slate-200" />
		<h1 class="mt-4 text-2xl font-bold text-slate-900">Inventario EDUmind</h1>
		<p class="mt-1 text-slate-600">Crea la cuenta de administración de este dispositivo.</p>
	</div>

	<form class="card space-y-4 p-6" {onsubmit}>
		{#if error}
			<p class="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert">{error}</p>
		{/if}
		<div>
			<label class="label" for="center_name">Nombre del centro</label>
			<input class="input" id="center_name" bind:value={centerName} placeholder="CEIP…" />
		</div>
		<div>
			<label class="label" for="name">Tu nombre *</label>
			<input class="input" id="name" bind:value={name} required />
		</div>
		<div>
			<label class="label" for="username">Usuario *</label>
			<input class="input" id="username" bind:value={username} required autocapitalize="none" autocomplete="username" placeholder="direccion" />
		</div>
		<div class="grid gap-4 sm:grid-cols-2">
			<div>
				<label class="label" for="password">Contraseña *</label>
				<input class="input" id="password" type="password" bind:value={password} required minlength="8" autocomplete="new-password" />
			</div>
			<div>
				<label class="label" for="password2">Repítela *</label>
				<input class="input" id="password2" type="password" bind:value={password2} required minlength="8" autocomplete="new-password" />
			</div>
		</div>
		<button class="btn-primary w-full" type="submit" disabled={saving}>Crear cuenta y empezar</button>
		<p class="text-xs text-slate-500">
			Apunta la contraseña: se guarda cifrada solo en este navegador y nadie puede recuperarla por ti. Si la
			pierdes, solo podrás volver a entrar restaurando una copia de seguridad desde la pantalla de acceso. Los
			equipos que ya estuvieran dados de alta se conservan.
		</p>
	</form>
</div>
