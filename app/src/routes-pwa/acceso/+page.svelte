<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { base } from '$app/paths';
	import QrCamera from '$lib/components/QrCamera.svelte';
	import { auth, loginWithCard, loginWithPassword, type Portal } from '$lib/local/auth.svelte';
	import { center } from '$lib/local/center.svelte';
	import { isCard } from '$lib/local/users';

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

	{#if !portal}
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
