const FONTS = {
	display: "/fonts/big-shoulders-display-800.ttf",
	body: "/fonts/hanken-grotesk-400.ttf",
	bold: "/fonts/hanken-grotesk-700.ttf",
} as const;
const CREST = "/images/logo-adcca-192.webp";

export interface A4Assets {
	readonly fonts: Record<keyof typeof FONTS, string>;
	/** PNG data URL, null if it couldn't be read: the sheet goes without it. */
	readonly crest: { data: string; ratio: number } | null;
}

let cached: Promise<A4Assets> | null = null;

async function base64(url: string): Promise<string> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`Failed to load ${url}`);
	const bytes = new Uint8Array(await response.arrayBuffer());
	let binary = "";
	const CHUNK = 32_768;
	for (let i = 0; i < bytes.length; i += CHUNK) {
		binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
	}
	return btoa(binary);
}

/** Any image the browser can read, as a PNG data URL jsPDF can embed, at most `maxWidth` pixels wide. */
export async function imageAsPng(
	url: string,
	maxWidth = Number.POSITIVE_INFINITY,
): Promise<{ data: string; ratio: number } | null> {
	try {
		// Never from the browser's cache: an image the page already showed in an <img> is cached
		// without the cross-origin headers, and reading that copy here fails, leaving it out of the PDF.
		const response = await fetch(url, { cache: "no-store" });
		if (!response.ok) return null;
		const bitmap = await createImageBitmap(await response.blob());
		const ratio = bitmap.width / bitmap.height;
		const canvas = document.createElement("canvas");
		const scale = Math.min(1, maxWidth / bitmap.width);
		canvas.width = Math.round(bitmap.width * scale);
		canvas.height = Math.round(bitmap.height * scale);
		canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		// Hundreds of diagrams can go through here; each lets go of its memory at once.
		bitmap.close();
		return { data: canvas.toDataURL("image/png"), ratio };
	} catch {
		return null;
	}
}

async function load(): Promise<A4Assets> {
	const [display, body, bold, crest] = await Promise.all([
		base64(FONTS.display),
		base64(FONTS.body),
		base64(FONTS.bold),
		imageAsPng(CREST),
	]);
	return { fonts: { display, body, bold }, crest };
}

/** The fonts and crest, fetched the first time a sheet is made. */
export function a4Assets(): Promise<A4Assets> {
	cached ??= load().catch((err) => {
		cached = null;
		throw err;
	});
	return cached;
}
