/**
 * Interpreta el texto de la pegatina o grabado de un equipo, por ejemplo:
 *
 *   SN# 5CD2280NB4
 *   ProdID 6Q8B3ES#ABE
 *   HP EliteBook 650 G9
 *
 * El texto llega del lector del propio dispositivo («Escanear texto» en iPad,
 * iPhone y Android), de copiar y pegar, o tecleado. No hay reconocimiento de
 * texto dentro de la app: sobre grabados de bajo contraste falla demasiado.
 */
export type LabelData = { serial?: string; productId?: string; brand?: string; model?: string };

const SERIE = /\b(?:S\s*\/?\s*N|SERIAL(?:\s*(?:NO|NUMBER|NUM))?|N[º°o]?\.?\s*(?:DE\s*)?SERIE)\b\s*[:=#.]*\s*([A-Z0-9-]{5,30})/i;
const PRODUCTO = /\b(?:PROD(?:UCT)?\s*(?:ID|NO|NUMBER)?|P\s*\/\s*N|PN|REF(?:ERENCIA)?\.?)\s*[:=#.]*\s*([A-Z0-9][A-Z0-9#-]{4,24})/i;

/** Marcas habituales en un centro. La clave es como aparece; el valor, como se guarda. */
const MARCAS: [RegExp, string][] = [
	[/^(HP|HEWLETT[- ]PACKARD)\b/i, 'HP'],
	[/^LENOVO\b/i, 'Lenovo'],
	[/^DELL\b/i, 'Dell'],
	[/^ACER\b/i, 'Acer'],
	[/^ASUS\b/i, 'ASUS'],
	[/^SAMSUNG\b/i, 'Samsung'],
	[/^APPLE\b/i, 'Apple'],
	[/^MICROSOFT\b/i, 'Microsoft'],
	[/^TOSHIBA\b/i, 'Toshiba'],
	[/^FUJITSU\b/i, 'Fujitsu'],
	[/^HUAWEI\b/i, 'Huawei'],
	[/^XIAOMI\b/i, 'Xiaomi'],
	[/^LG\b/i, 'LG'],
	[/^MSI\b/i, 'MSI'],
	[/^EPSON\b/i, 'Epson'],
	[/^BROTHER\b/i, 'Brother'],
	[/^CANON\b/i, 'Canon'],
	[/^BENQ\b/i, 'BenQ'],
	[/^OPTOMA\b/i, 'Optoma'],
	[/^SMART\b/i, 'SMART'],
	[/^PROMETHEAN\b/i, 'Promethean']
];

export function parseLabel(raw: string): LabelData {
	const data: LabelData = {};
	const lineas = raw
		.split(/[\r\n]+/)
		.map((l) => l.trim())
		.filter(Boolean);

	for (let linea of lineas) {
		// El lector puede devolver todo en una sola línea: se van retirando los
		// datos ya reconocidos y se sigue buscando en lo que queda.
		const serie = linea.match(SERIE);
		if (serie && !data.serial) {
			data.serial = serie[1].toUpperCase();
			linea = linea.replace(serie[0], ' ');
		}
		const producto = linea.match(PRODUCTO);
		if (producto && !data.productId) {
			data.productId = producto[1].toUpperCase();
			linea = linea.replace(producto[0], ' ');
		}
		linea = linea.replace(/\s+/g, ' ').trim();
		if (!linea || data.brand) continue;
		for (const [patron, marca] of MARCAS) {
			const m = linea.match(patron);
			if (!m) continue;
			data.brand = marca;
			const resto = linea.slice(m[0].length).trim();
			if (resto) data.model = resto;
			break;
		}
	}
	return data;
}
