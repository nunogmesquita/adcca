import { describe, expect, it } from "vitest";
import { GifWriter, paletteOf } from "./gif";

const WIDTH = 60;
const HEIGHT = 40;

/** A picture with `colours` different colours scattered over it. */
function picture(colours: number, seed: number): Uint8Array {
	const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
	let state = seed;
	for (let i = 0; i < WIDTH * HEIGHT; i++) {
		state = (state * 1103515245 + 12345) & 0x7fffffff;
		pixels.set([(state >> 8) % colours, 100, 200, 255], i * 4);
	}
	return pixels;
}

/** Reads a GIF back into the pictures a viewer would show, by the format's own rules. */
function read(gif: Uint8Array): { ms: number; pixels: number[] }[] {
	let at = 13;
	const table = gif.slice(at, at + 768);
	at += 768 + 19;
	const canvas = new Array<number>(WIDTH * HEIGHT).fill(-1);
	const pictures: { ms: number; pixels: number[] }[] = [];
	while (gif[at] === 0x21) {
		const ms = ((gif[at + 4] ?? 0) | ((gif[at + 5] ?? 0) << 8)) * 10;
		at += 8 + 11;
		const data: number[] = [];
		while (gif[at]) {
			data.push(...gif.slice(at + 1, at + 1 + (gif[at] ?? 0)));
			at += 1 + (gif[at] ?? 0);
		}
		at++;
		decode(data).forEach((c, i) => {
			if (c !== 255) canvas[i] = table[c * 3] ?? -1;
		});
		pictures.push({ ms, pixels: [...canvas] });
	}
	expect(gif[at]).toBe(0x3b);
	return pictures;
}

function decode(data: number[]): number[] {
	const out: number[] = [];
	let codes: number[][] = [];
	let size = 9;
	let previous: number[] | null = null;
	let position = 0;
	const reset = () => {
		codes = Array.from({ length: 258 }, (_, i) => [i]);
		size = 9;
		previous = null;
	};
	reset();
	for (;;) {
		let code = 0;
		for (let b = 0; b < size; b++, position++)
			code |= (((data[position >> 3] ?? 0) >> (position & 7)) & 1) << b;
		if (code === 257) return out;
		if (code === 256) {
			reset();
			continue;
		}
		const before: number[] | null = previous;
		const entry: number[] = codes[code] ?? [...(before ?? []), before?.[0] ?? 0];
		out.push(...entry);
		if (before && codes.length < 4096) codes.push([...before, entry[0] ?? 0]);
		if (codes.length === 1 << size && size < 12) size++;
		previous = entry;
	}
}

const reds = (pixels: Uint8Array) => [...pixels].filter((_, i) => i % 4 === 0);

describe("GifWriter", () => {
	it.each([2, 40, 200])("reads back exactly the pictures put in, with %i colours", (colours) => {
		const pictures = [picture(colours, 1), picture(colours, 2), picture(colours, 2)];
		const gif = new GifWriter(WIDTH, HEIGHT, paletteOf(pictures));
		for (const p of pictures) gif.add(p, 80);
		const seen = read(gif.finish());
		expect(seen.map((p) => p.ms)).toEqual([80, 80, 80]);
		expect(seen.map((p) => p.pixels)).toEqual(pictures.map(reds));
	});

	it("gives a colour outside the palette the nearest one", () => {
		const gif = new GifWriter(WIDTH, HEIGHT, [0x0064c8, 0xff64c8]);
		gif.add(picture(100, 1), 100);
		expect(new Set(read(gif.finish())[0]?.pixels)).toEqual(new Set([0]));
	});
});
