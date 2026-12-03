<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { auth, checkIdle, initAuth, isBare, logout, redirectFor, touch } from '$lib/local/auth.svelte';
	import { ROLE_NAME } from '$lib/local/users';
	import { center, loadCenter } from '$lib/local/center.svelte';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	type NavItem = { href: string; label: string; icon: string };
	const ESCANEAR: NavItem = {
		href: '/scan',
		label: 'Escanear',
		icon: 'M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2M4 12h16'
	};
	const CESION: NavItem = {
		href: '/cesion',
		label: 'Cesión de equipos',
		icon: 'M8 7V3m8 4V3M4 11h16M5 7h14a1 1 0 011 1v11a1 1 0 01-1 1H5a1 1 0 01-1-1V8a1 1 0 011-1z'
	};
	// Menú de Administración: todo. El de Cesión, solo lo del docente.
	const NAV_ADMIN: NavItem[] = [
		{ href: '/', label: 'Panel', icon: 'M3 12l9-9 9 9M5 10v10a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V10' },
		ESCANEAR,
		{
			href: '/devices',
			label: 'Equipos',
			icon: 'M9 17H7A2 2 0 015 15V5a2 2 0 012-2h10a2 2 0 012 2v10a2 2 0 01-2 2h-2M9 17v4h6v-4M9 17h6'
		},
		CESION,
		{
			href: '/spaces',
			label: 'Aulas',
			icon: 'M3 21h18M5 21V5a2 2 0 012-2h10a2 2 0 012 2v16M9 21v-4h6v4M9 7h.01M15 7h.01M9 11h.01M15 11h.01'
		},
		{
			href: '/users',
			label: 'Usuarios',
			icon: 'M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-2a4 4 0 10-4-4 4 4 0 004 4zm6 0a3 3 0 10-2.5-1.35'
		},
		{
			href: '/settings',
			label: 'Ajustes y copia',
			icon: 'M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m0 0l-4-4m4 4l4-4'
		}
	];
	const NAV_CESION: NavItem[] = [CESION, ESCANEAR];

	let menuOpen = $state(false);
	let dbError = $state<string | null>(null);
	const online = $state({ value: true });

	// Ruta sin el prefijo de publicación, para marcar la sección activa.
	const path = $derived(page.url.pathname.slice(base.length) || '/');
	const isActive = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

	const NAV = $derived(auth.user?.role === 'admin' && auth.portal === 'admin' ? NAV_ADMIN : NAV_CESION);
	// Cada pantalla exige un perfil: si no toca verla, se va a la que corresponde.
	const destino = $derived(auth.ready ? redirectFor(path) : null);
	$effect(() => {
		if (destino) goto(`${base}${destino}`, { replaceState: true });
	});

	onMount(() => {
		Promise.all([loadCenter(), initAuth()]).catch((e) => {
			console.error(e);
			dbError =
				'Este navegador no deja guardar datos (¿ventana privada o almacenamiento bloqueado?). El inventario no funcionará así.';
		});
		online.value = navigator.onLine;
		const on = () => (online.value = true);
		const off = () => (online.value = false);
		window.addEventListener('online', on);
		window.addEventListener('offline', off);
		// Dispositivo compartido: la sesión se cierra sola si nadie lo usa.
		window.addEventListener('pointerdown', touch);
		window.addEventListener('keydown', touch);
		const reloj = setInterval(checkIdle, 15_000);
		return () => {
			window.removeEventListener('online', on);
			window.removeEventListener('offline', off);
			window.removeEventListener('pointerdown', touch);
			window.removeEventListener('keydown', touch);
			clearInterval(reloj);
		};
	});
</script>

{#if dbError}
	<p class="m-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{dbError}</p>
{:else if !auth.ready || destino}
	<!-- Comprobando quién hay y qué puede ver: no se pinta nada todavía -->
{:else if isBare(path)}
	{@render children()}
{:else}
<div class="flex min-h-screen">
	<aside
		class="print:hidden fixed inset-y-0 left-0 z-40 w-64 -translate-x-full border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 {menuOpen
			? 'translate-x-0'
			: ''}"
	>
		<div class="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
			<img
				src="{base}/logo-edumind.png"
				alt="EDUmind"
				class="h-9 w-9 shrink-0 rounded-xl object-contain ring-1 ring-slate-200"
			/>
			<div class="min-w-0">
				<p class="truncate text-sm font-bold text-slate-900">Inventario EDUmind</p>
				<p class="truncate text-xs text-slate-500">{center.name}</p>
			</div>
		</div>
		<nav class="space-y-1 p-3" aria-label="Navegación principal">
			{#each NAV as item (item.href)}
				<a
					href="{base}{item.href}"
					aria-current={isActive(item.href) ? 'page' : undefined}
					class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors {isActive(
						item.href
					)
						? 'bg-brand-50 text-brand-800'
						: 'text-slate-700 hover:bg-slate-100'}"
					onclick={() => (menuOpen = false)}
				>
					<svg
						class="h-5 w-5 shrink-0"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="1.8"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d={item.icon}></path>
					</svg>
					{item.label}
				</a>
			{/each}
		</nav>
		<p class="px-5 py-3 text-xs text-slate-500">
			Los datos se guardan solo en este navegador. Haz copia de seguridad con frecuencia.
		</p>
	</aside>

	{#if menuOpen}
		<button
			class="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
			aria-label="Cerrar menú"
			onclick={() => (menuOpen = false)}
		></button>
	{/if}

	<div class="flex min-w-0 flex-1 flex-col">
		<header
			class="print:hidden sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8"
		>
			<button class="btn-secondary p-2 lg:hidden" aria-label="Abrir menú" onclick={() => (menuOpen = true)}>
				<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round"></path>
				</svg>
			</button>
			<div class="flex flex-1 items-center justify-end gap-4">
				<span class="badge {online.value ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">
					{online.value ? 'Con conexión' : 'Sin conexión · funciona igual'}
				</span>
				{#if auth.user}
					<div class="text-right">
						<p class="text-sm font-semibold text-slate-800">{auth.user.name}</p>
						<p class="text-xs text-slate-500">{ROLE_NAME[auth.user.role]}</p>
					</div>
					<button class="btn-secondary" onclick={() => logout()}>Salir</button>
				{/if}
			</div>
		</header>
		<main class="flex-1 px-4 py-6 lg:px-8 lg:py-8">
			{@render children()}
		</main>
	</div>
</div>
{/if}
