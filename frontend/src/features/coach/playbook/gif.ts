/**
 * Writes an animated GIF: one palette for all of it, and after the first picture only the pixels that
 * changed, the rest left transparent. A move is a few flat colours, so this stays small and quick.
 */

const TRANSPARENT = 255;
const MAX_CODE = 4096;
const CLEAR = 256;
const END = 257;

/** RGBA pixels, as a canvas gives them. */
type Pixels = Uint8ClampedArray | Uint8Array;

const colourAt = (pixels: Pixels, i: number) =>
	((pixels[i] ?? 0) << 16) | ((pixels[i + 1] ?? 0) << 8) | (pixels[i + 2] ?? 0);

/** The 255 colours most used in some pictures, as 0xRRGGBB. The last place is for "unchanged". */
export function paletteOf(pictures: readonly Pixels[]): number[] {
	const uses = new Map<number, number>();
	for (const pixels of pictures) {
		for (let i = 0; i < pixels.length; i += 4) {
			const colour = colourAt(pixels, i);
			uses.set(colour, (uses.get(colour) ?? 0) + 1);
		}
	}
	return [...uses.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, TRANSPARENT)
		.map(([colour]) => colour);
}

export class GifWriter {
	private readonly bytes: number[] = [];
	private readonly known = new Map<number, number>();
	private previous: Uint8Array | null = null;

	constructor(
		private readonly width: number,
		private readonly height: number,
		private readonly palette: readonly number[],
	) {
		this.text("GIF89a");
		this.short(width);
		this.short(height);
		// A global table of 256 colours, 8 bits each.
		this.bytes.push(0xf7, 0, 0);
		for (let i = 0; i < 256; i++) {
			const colour = palette[i] ?? 0;
			this.bytes.push(colour >> 16, (colour >> 8) & 255, colour & 255);
		}
		// Play for ever.
		this.bytes.push(0x21, 0xff, 11);
		this.text("NETSCAPE2.0");
		this.bytes.push(3, 1, 0, 0, 0);
	}

	/** Adds a picture shown for `ms`. */
	add(pixels: Pixels, ms: number) {
		const indexed = new Uint8Array(this.width * this.height);
		for (let i = 0; i < indexed.length; i++) indexed[i] = this.nearest(colourAt(pixels, i * 4));
		const before = this.previous;
		const drawn = before ? indexed.map((c, i) => (c === before[i] ? TRANSPARENT : c)) : indexed;
		this.previous = indexed;

		// Keep what is there, with one see-through colour.
		this.bytes.push(0x21, 0xf9, 4, 0b0000_0101);
		this.short(Math.round(ms / 10));
		this.bytes.push(TRANSPARENT, 0);
		this.bytes.push(0x2c);
		this.short(0);
		this.short(0);
		this.short(this.width);
		this.short(this.height);
		this.bytes.push(0, 8);
		const packed = compress(drawn);
		for (let i = 0; i < packed.length; i += 255) {
			const block = packed.slice(i, i + 255);
			this.bytes.push(block.length, ...block);
		}
		this.bytes.push(0);
	}

	finish(): Uint8Array<ArrayBuffer> {
		return new Uint8Array([...this.bytes, 0x3b]);
	}

	private nearest(colour: number): number {
		const seen = this.known.get(colour);
		if (seen !== undefined) return seen;
		let best = 0;
		let closest = Number.POSITIVE_INFINITY;
		this.palette.forEach((other, i) => {
			const r = (colour >> 16) - (other >> 16);
			const g = ((colour >> 8) & 255) - ((other >> 8) & 255);
			const b = (colour & 255) - (other & 255);
			const distance = r * r + g * g + b * b;
			if (distance < closest) {
				closest = distance;
				best = i;
			}
		});
		this.known.set(colour, best);
		return best;
	}

	private short(value: number) {
		this.bytes.push(value & 255, value >> 8);
	}

	private text(value: string) {
		for (const letter of value) this.bytes.push(letter.charCodeAt(0));
	}
}

/** GIF's own LZW: codes grow from 9 to 12 bits, and the table starts again when it is full. */
function compress(pixels: Uint8Array): number[] {
	const out: number[] = [];
	const table = new Uint16Array(MAX_CODE << 8);
	let used: number[] = [];
	let next = END + 1;
	let size = 9;
	let buffer = 0;
	let bits = 0;
	const emit = (code: number) => {
		buffer |= code << bits;
		bits += size;
		while (bits >= 8) {
			out.push(buffer & 255);
			buffer >>>= 8;
			bits -= 8;
		}
	};

	emit(CLEAR);
	let prefix = pixels[0] ?? 0;
	for (let i = 1; i < pixels.length; i++) {
		const pixel = pixels[i] ?? 0;
		const key = (prefix << 8) | pixel;
		const code = table[key];
		if (code) {
			prefix = code;
			continue;
		}
		emit(prefix);
		prefix = pixel;
		if (next < MAX_CODE) {
			table[key] = next;
			used.push(key);
			if (next === 1 << size) size++;
			next++;
			continue;
		}
		emit(CLEAR);
		for (const entry of used) table[entry] = 0;
		used = [];
		next = END + 1;
		size = 9;
	}
	emit(prefix);
	// The reader adds one more code after that one, and may widen before the end mark.
	if (next === 1 << size && size < 12) size++;
	emit(END);
	if (bits > 0) out.push(buffer & 255);
	return out;
}
