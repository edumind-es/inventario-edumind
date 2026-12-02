<script lang="ts">
	import { onDestroy } from 'svelte';
	import { QR_PREFIX } from '$lib/qr';
	import { serialCandidates, type SerialCandidate } from '$lib/serial-parse';
	import type { IScannerControls } from '@zxing/browser';

	// `onpick` recibe el código que la persona elige como número de serie.
	let { onpick }: { onpick: (code: string) => void } = $props();

	let cameraOn = $state(false);
	let busy = $state(false);
	let error = $state<string | null>(null);
	let videoEl = $state<HTMLVideoElement | null>(null);
	// Una pegatina suele traer varios códigos, y un QR o DataMatrix varios datos
	// dentro: se listan todos los candidatos y la persona elige el de serie.
	let found = $state<SerialCandidate[]>([]);
	let controls: IScannerControls | null = null;

	function addRead(text: string) {
		// Se ignora la etiqueta QR propia del inventario: no es un número de serie.
		if (!text.trim() || text.startsWith(QR_PREFIX + '|')) return;
		const nuevos = serialCandidates(text).filter((c) => !found.some((f) => f.value === c.value));
		if (nuevos.length) found = [...found, ...nuevos].sort((a, b) => Number(b.likely) - Number(a.likely));
	}

	/** Lector ZXing con «esfuerzo extra»: más lento, pero lee códigos pequeños o torcidos. */
	async function createReader() {
		const [{ BrowserMultiFormatReader }, { DecodeHintType }] = await Promise.all([
			import('@zxing/browser'),
			import('@zxing/library')
		]);
		const hints = new Map<number, unknown>([[DecodeHintType.TRY_HARDER, true]]);
		return new BrowserMultiFormatReader(hints as never);
	}

	/* ------------------------------ Cámara en vivo ------------------------------ */
	// ZXing se carga solo al pulsar «Escanear» (es pesado).
	async function startCamera() {
		error = null;
		found = [];
		try {
			const reader = await createReader();
			cameraOn = true;
			await Promise.resolve(); // deja que Svelte monte el <video>
			// Se pide la cámara trasera a la mayor resolución razonable: los QR y
			// DataMatrix de las pegatinas miden pocos milímetros y a 640×480 no se leen.
			controls = await reader.decodeFromConstraints(
				{
					audio: false,
					video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
				},
				videoEl!,
				(result) => {
					if (result) addRead(result.getText());
				}
			);
		} catch (e) {
			error =
				'No se pudo acceder a la cámara. Comprueba los permisos del navegador, usa «Desde foto» o escribe el número a mano.';
			cameraOn = false;
			console.error(e);
		}
	}

	function stopCamera() {
		controls?.stop();
		controls = null;
		cameraOn = false;
	}

	/* ------------------------------- Desde una foto ------------------------------- */
	// Una foto usa toda la resolución de la cámara (mucho más que el vídeo) y deja
	// acercarse y enfocar con calma: es lo más fiable para códigos muy pequeños.
	type Detector = { detect(source: ImageBitmapSource): Promise<{ rawValue: string }[]> };

	async function onPhoto(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // permite repetir con el mismo archivo
		if (!file) return;
		stopCamera();
		error = null;
		busy = true;
		const antes = found.length;
		try {
			// 1º el lector del propio navegador, si existe: detecta varios códigos de una vez.
			const Nativo = (globalThis as { BarcodeDetector?: new () => Detector }).BarcodeDetector;
			if (Nativo) {
				try {
					const bitmap = await createImageBitmap(file);
					for (const c of await new Nativo().detect(bitmap)) addRead(c.rawValue);
					bitmap.close();
				} catch (e) {
					console.warn('Lector nativo no disponible para esta imagen', e);
				}
			}
			// 2º ZXing, que funciona en cualquier navegador.
			if (found.length === antes) {
				const url = URL.createObjectURL(file);
				try {
					const reader = await createReader();
					addRead((await reader.decodeFromImageUrl(url)).getText());
				} catch {
					/* sin código legible: se avisa abajo */
				} finally {
					URL.revokeObjectURL(url);
				}
			}
			if (found.length === antes) {
				error =
					'No se encontró ningún código en la foto. Acércate más, evita reflejos y que el código ocupe buena parte de la imagen.';
			}
		} finally {
			busy = false;
		}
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
<label class="btn-secondary shrink-0" class:opacity-50={busy}>
	{busy ? 'Leyendo…' : 'Desde foto'}
	<!-- En móvil y tablet `capture` abre directamente la cámara; en ordenador, el selector de archivos -->
	<input class="sr-only" type="file" accept="image/*" capture="environment" disabled={busy} onchange={onPhoto} />
</label>

{#if error}
	<p class="mt-2 basis-full rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>
{/if}

{#if cameraOn}
	<div class="mt-2 basis-full overflow-hidden rounded-xl bg-black">
		<!-- svelte-ignore a11y_media_has_caption -->
		<video bind:this={videoEl} class="aspect-video w-full object-cover" autoplay playsinline></video>
	</div>
	{#if found.length === 0}
		<p class="mt-2 basis-full text-sm text-slate-500">
			Apunta al código de barras, QR o DataMatrix de la pegatina. Si es muy pequeño, prueba «Desde foto».
		</p>
	{/if}
{/if}

{#if found.length > 0}
	<div class="mt-2 basis-full">
		<p class="text-sm text-slate-600">Pulsa el dato que corresponde al número de serie:</p>
		<ul class="mt-2 flex flex-wrap gap-2">
			{#each found as c (c.value)}
				<li>
					<button
						class="font-mono {c.likely ? 'btn-primary' : 'btn-secondary'}"
						type="button"
						title={c.likely ? 'Tiene forma de número de serie' : undefined}
						onclick={() => pick(c.value)}
					>
						{c.value}
					</button>
				</li>
			{/each}
		</ul>
		<button class="mt-2 text-xs text-slate-500 underline" type="button" onclick={() => (found = [])}>
			Descartar lecturas
		</button>
	</div>
{/if}
