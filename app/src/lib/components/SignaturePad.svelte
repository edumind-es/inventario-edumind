<script lang="ts">
	import { onMount } from 'svelte';

	// Recuadro para firmar con el dedo, un lápiz o el ratón.
	// `onchange` recibe la firma como imagen PNG, o null si se ha borrado.
	let { onchange }: { onchange: (image: string | null) => void } = $props();

	// Tamaño interno fijo: la imagen guardada es igual en cualquier pantalla.
	const ANCHO = 900;
	const ALTO = 300;
	// Con menos trazo que esto es un toque accidental, no una firma.
	const TRAZO_MINIMO = 60;

	let canvas = $state<HTMLCanvasElement | null>(null);
	let ctx: CanvasRenderingContext2D | null = null;
	let dibujando = false;
	let largo = 0;
	let ultimo = { x: 0, y: 0 };
	let vacio = $state(true);

	function limpiar() {
		if (!ctx) return;
		ctx.fillStyle = '#fff';
		ctx.fillRect(0, 0, ANCHO, ALTO);
		largo = 0;
		vacio = true;
		onchange(null);
	}

	onMount(() => {
		ctx = canvas!.getContext('2d');
		if (!ctx) return;
		ctx.lineWidth = 3.5;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.strokeStyle = '#0f172a';
		limpiar();
	});

	/** Posición del puntero en las coordenadas internas del lienzo. */
	function punto(e: PointerEvent) {
		const r = canvas!.getBoundingClientRect();
		return { x: ((e.clientX - r.left) / r.width) * ANCHO, y: ((e.clientY - r.top) / r.height) * ALTO };
	}

	function empezar(e: PointerEvent) {
		if (!ctx) return;
		e.preventDefault();
		canvas!.setPointerCapture(e.pointerId);
		dibujando = true;
		ultimo = punto(e);
	}

	function mover(e: PointerEvent) {
		if (!dibujando || !ctx) return;
		e.preventDefault();
		const p = punto(e);
		ctx.beginPath();
		ctx.moveTo(ultimo.x, ultimo.y);
		ctx.lineTo(p.x, p.y);
		ctx.stroke();
		largo += Math.hypot(p.x - ultimo.x, p.y - ultimo.y);
		ultimo = p;
	}

	function terminar() {
		if (!dibujando) return;
		dibujando = false;
		if (largo < TRAZO_MINIMO) return;
		vacio = false;
		onchange(canvas!.toDataURL('image/png'));
	}
</script>

<div>
	<canvas
		bind:this={canvas}
		width={ANCHO}
		height={ALTO}
		class="w-full touch-none rounded-lg border-2 border-dashed border-slate-300 bg-white"
		aria-label="Recuadro para firmar"
		onpointerdown={empezar}
		onpointermove={mover}
		onpointerup={terminar}
		onpointercancel={terminar}
	></canvas>
	<div class="mt-1 flex items-center justify-between text-xs text-slate-500">
		<span>Firma dentro del recuadro con el dedo, un lápiz o el ratón.</span>
		<button class="underline disabled:opacity-40" type="button" disabled={vacio} onclick={limpiar}>
			Borrar firma
		</button>
	</div>
</div>
