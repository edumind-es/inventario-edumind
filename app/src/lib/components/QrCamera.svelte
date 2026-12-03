<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { IScannerControls } from '@zxing/browser';

	// Lector de códigos con la cámara. Avisa con `onread` de cada lectura y se detiene.
	let { onread, hint = 'Apunta al código QR…' }: { onread: (text: string) => void; hint?: string } = $props();

	let cameraOn = $state(false);
	let error = $state<string | null>(null);
	let videoEl = $state<HTMLVideoElement | null>(null);
	let controls: IScannerControls | null = null;

	// ZXing se carga solo al activar la cámara (es pesado).
	async function start() {
		error = null;
		try {
			const { BrowserMultiFormatReader } = await import('@zxing/browser');
			const reader = new BrowserMultiFormatReader();
			cameraOn = true;
			await Promise.resolve(); // deja que Svelte monte el <video>
			controls = await reader.decodeFromVideoDevice(undefined, videoEl!, (result) => {
				if (result) {
					stop();
					onread(result.getText());
				}
			});
		} catch (e) {
			error = 'No se pudo acceder a la cámara. Comprueba los permisos del navegador.';
			cameraOn = false;
			console.error(e);
		}
	}

	function stop() {
		controls?.stop();
		controls = null;
		cameraOn = false;
	}

	onDestroy(stop);
</script>

{#if cameraOn}
	<div class="overflow-hidden rounded-xl bg-black">
		<!-- svelte-ignore a11y_media_has_caption -->
		<video bind:this={videoEl} class="aspect-video w-full object-cover" autoplay playsinline></video>
	</div>
	<div class="mt-2 flex items-center justify-between gap-3">
		<p class="text-sm text-slate-500">{hint}</p>
		<button class="btn-secondary" type="button" onclick={stop}>Detener</button>
	</div>
{:else}
	<button class="btn-secondary w-full" type="button" onclick={start}>Activar cámara</button>
{/if}
{#if error}
	<p class="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>
{/if}
