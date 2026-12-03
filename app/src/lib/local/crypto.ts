/**
 * Cifrado de claves de la edición PWA, con la API criptográfica del navegador
 * (WebCrypto). Nunca se guarda una contraseña ni una tarjeta tal cual: solo su
 * resumen, de modo que la copia de seguridad tampoco las contiene.
 *
 * Aviso honesto: esto protege las claves, no los datos. Quien tenga el
 * dispositivo y conocimientos técnicos puede leer el inventario del navegador.
 */
const enc = new TextEncoder();

function b64(buf: ArrayBuffer | Uint8Array): string {
	const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
	let s = '';
	for (const b of bytes) s += String.fromCharCode(b);
	return btoa(s);
}

/** Texto aleatorio apto para URL y para un código QR. */
export function randomToken(bytes = 24): string {
	return b64(crypto.getRandomValues(new Uint8Array(bytes)))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}

export async function sha256(text: string): Promise<string> {
	return b64(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

const ITERACIONES = 150_000;

/** Resumen lento de una contraseña (PBKDF2-SHA256) con su sal. */
export async function hashPassword(password: string, salt = randomToken(16)): Promise<{ salt: string; hash: string }> {
	const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITERACIONES },
		key,
		256
	);
	return { salt, hash: b64(bits) };
}
