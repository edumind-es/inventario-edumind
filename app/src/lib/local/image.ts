/**
 * Reduce una foto a un JPEG de tamaño contenido antes de guardarla.
 * Una foto de móvil ocupa varios megas; un documento se lee bien con
 * 1600 px de lado mayor y pesa unas pocas centenas de KB.
 */
export async function photoToDataUrl(file: Blob, maxSide = 1600, quality = 0.72): Promise<string> {
	const url = URL.createObjectURL(file);
	try {
		const img = new Image();
		img.src = url;
		await img.decode();
		const escala = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
		canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
		const ctx = canvas.getContext('2d')!;
		// Fondo blanco: un PNG con transparencia saldría negro al pasar a JPEG.
		ctx.fillStyle = '#fff';
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
		return canvas.toDataURL('image/jpeg', quality);
	} finally {
		URL.revokeObjectURL(url);
	}
}
