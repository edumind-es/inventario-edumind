/**
 * Separa lo leído en una pegatina en posibles números de serie.
 *
 * Un código de barras clásico trae un solo dato, pero los QR y DataMatrix de
 * los fabricantes (HP, Lenovo, Dell…) suelen juntar varios en un mismo código:
 * número de serie, referencia de producto, MAC, una URL de soporte, etc.
 * Aquí se trocean para que la persona elija, con los más probables primero.
 */

/** Etiquetas que suelen preceder al número de serie dentro del texto. */
const ETIQUETA_SERIE = /(?:S\/?N|SN|SERIAL(?:\s*(?:NO|NUMBER|NUM))?|N[º°o]?\s*(?:DE\s*)?SERIE)\s*[:=#]?\s*([A-Z0-9-]{5,30})/gi;

/** Letras y cifras mezcladas, sin separadores: forma típica de un número de serie. */
function pareceSerie(t: string): boolean {
	return /^[A-Z0-9]{7,20}$/.test(t) && /[A-Z]/.test(t) && /\d/.test(t);
}

export type SerialCandidate = { value: string; likely: boolean };

export function serialCandidates(raw: string): SerialCandidate[] {
	const text = raw.trim();
	if (!text) return [];

	const vistos = new Set<string>();
	const etiquetados: string[] = [];
	const probables: string[] = [];
	const resto: string[] = [];
	const anotar = (lista: string[], valor: string) => {
		const v = valor.trim().toUpperCase();
		if (v.length < 4 || v.length > 40 || vistos.has(v)) return;
		vistos.add(v);
		lista.push(v);
	};

	// 1. Lo que venga marcado expresamente como número de serie («S/N: …»).
	for (const m of text.matchAll(ETIQUETA_SERIE)) anotar(etiquetados, m[1]);

	// 2. Cada trozo del texto. En una URL interesan también sus parámetros (…?sn=XXXX).
	const trozos = text.split(/[\s,;|&?=/\\"'<>()[\]{}]+/).filter(Boolean);
	for (const t of trozos) {
		const limpio = t.replace(/^[:.#-]+|[:.#-]+$/g, '');
		// Sin ninguna cifra es una palabra (marca, «SERIE», dominio web…), no un número de serie.
		if (!/\d/.test(limpio)) continue;
		anotar(pareceSerie(limpio.toUpperCase()) ? probables : resto, limpio);
	}

	// 3. El texto completo, por si el número de serie lleva espacios o guiones.
	if (trozos.length > 1 && text.length <= 40) anotar(resto, text);

	return [
		...etiquetados.map((value) => ({ value, likely: true })),
		...probables.map((value) => ({ value, likely: true })),
		...resto.map((value) => ({ value, likely: false }))
	];
}
