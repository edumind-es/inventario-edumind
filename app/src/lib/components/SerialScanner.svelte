<script lang="ts">
	import { onDestroy } from 'svelte';
	import { QR_PREFIX } from '$lib/qr';
	import type { IScannerControls } from '@zxing/browser';

	// `onpick` recibe el código que la persona elige como número de serie.
	let { onpick }: { onpick: (code: string) => void } = $props();

	let cameraOn = $state(false);
	let cameraError = $state<string | null>(null);
	let videoEl = $state<HTMLVideoElement | null>(null);
	// Una pegatina suele traer varios códigos (serie, referencia, MAC…):
	// se listan todos los leídos y la persona elige cuál es el de serie.
	let found = $state<string[]>([]);
	let controls: IScannerControls | null = null;

	// ZXing se carga solo al pulsar «Escanear» (es pesado).
	async function startCamera() {
		cameraError = null;
		found = [];
		try {
			const { BrowserMultiFormatReader } = await import('@zxing/browser');
			const reader = new BrowserMultiFormatReader();
			cameraOn = true;
			await Promise.resolve(); // deja que Svelte monte el <video>
			controls = await reader.decodeFromVideoDevice(undefined, videoEl!, (result) => {
				const text = result?.getText().trim();
				if (!text) return;
				// Se ignora la etiqueta QR propia del inventario: no es un número de serie.
				if (text.startsWith(QR_PREFIX + '|')) return;
				if (!found.includes(text)) found = [...found, text];
			});
		} catch (e) {
			cameraError =
				'No se pudo acceder a la cámara. Comprueba los permisos del navegador o escribe el número a mano.';
			cameraOn = false;
			console.error(e);
		}
	}

	function stopCamera() {
		controls?.stop();
		controls = null;
		cameraOn = false;
	}

	function pick(code: string) {
		stopCamera();
		found = [];
		onpick(code);
	}

	onDestroy(stopCamera);
</script>

{#if cameraOn}
	<button class="btn-secondary shrink-0" type="button" onclick={stopCamera}>Detener</button>
{:else}
	<button class="btn-secondary shrink-0" type="button" onclick={startCamera}>Escanear</button>
{/if}

{#if cameraError}
	<p class="mt-2 basis-full rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{cameraError}</p>
{/if}

{#if cameraOn}
	<div class="mt-2 basis-full">
		<div class="overflow-hidden rounded-xl bg-black">
			<!-- svelte-ignore a11y_media_has_caption -->
			<video bind:this={videoEl} class="aspect-video w-full object-cover" autoplay playsinline></video>
		</div>
		{#if found.length === 0}
			<p class="mt-2 text-sm text-slate-500">Apunta al código de barras del número de serie (S/N)…</p>
		{:else}
			<p class="mt-2 text-sm text-slate-600">Pulsa el código que corresponde al número de serie:</p>
			<ul class="mt-2 flex flex-wrap gap-2">
				{#each found as code (code)}
					<li>
						<button class="btn-secondary font-mono" type="button" onclick={() => pick(code)}>{code}</button>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}
