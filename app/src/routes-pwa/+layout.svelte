<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { center, loadCenter } from '$lib/local/center.svelte';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	// Fase 1 de la PWA: sin usuarios ni préstamos (el inventario es de este equipo).
	const NAV = [
		{ href: '/', label: 'Panel', icon: 'M3 12l9-9 9 9M5 10v10a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V10' },
		{
			href: '/scan',
			label: 'Escanear',
			icon: 'M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2M4 12h16'
		},
		{
			href: '/devices',
			label: 'Equipos',
			icon: 'M9 17H7A2 2 0 015 15V5a2 2 0 012-2h10a2 2 0 012 2v10a2 2 0 01-2 2h-2M9 17v4h6v-4M9 17h6'
		},
		{
			href: '/settings',
			label: 'Ajustes y copia',
			icon: 'M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m0 0l-4-4m4 4l4-4'
		}
	];

	let menuOpen = $state(false);
	let dbError = $state<string | null>(null);
	const online = $state({ value: true });

	// Ruta sin el prefijo de publicación, para marcar la sección activa.
	const path = $derived(page.url.pathname.slice(base.length) || '/');
	const isActive = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

	onMount(() => {
		loadCenter().catch((e) => {
			console.error(e);
			dbError =
				'Este navegador no deja guardar datos (¿ventana privada o almacenamiento bloqueado?). El inventario no funcionará así.';
		});
		online.value = navigator.onLine;
		const on = () => (online.value = true);
		const off = () => (online.value = false);
		window.addEventListener('online', on);
		window.addEventListener('offline', off);
		return () => {
			window.removeEventListener('online', on);
			window.removeEventListener('offline', off);
		};
	});
</script>

<div class="flex min-h-screen">
	<aside
		class="fixed inset-y-0 left-0 z-40 w-64 -translate-x-full border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 {menuOpen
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
			class="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8"
		>
			<button class="btn-secondary p-2 lg:hidden" aria-label="Abrir menú" onclick={() => (menuOpen = true)}>
				<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round"></path>
				</svg>
			</button>
			<div class="flex flex-1 items-center justify-end">
				<span class="badge {online.value ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">
					{online.value ? 'Con conexión' : 'Sin conexión · funciona igual'}
				</span>
			</div>
		</header>
		<main class="flex-1 px-4 py-6 lg:px-8 lg:py-8">
			{#if dbError}
				<p class="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{dbError}</p>
			{/if}
			{@render children()}
		</main>
	</div>
</div>
