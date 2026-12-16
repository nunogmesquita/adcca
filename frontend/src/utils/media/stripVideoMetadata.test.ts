import { describe, expect, it } from "vitest";
import { stripVideoMetadata } from "./stripVideoMetadata";

const text = new TextEncoder();
const LOCATION = "+41.3794-008.3897+120.000/";

/** A box type as its four bytes; "©" is one byte (0xA9) in a box type. */
const typeBytes = (type: string) => Uint8Array.from(type, (c) => c.charCodeAt(0));

/** One box: a 32-bit size, the type, then the content. */
function box(type: string, ...content: Uint8Array[]): Uint8Array {
	const size = 8 + content.reduce((sum, part) => sum + part.length, 0);
	const out = new Uint8Array(size);
	new DataView(out.buffer).setUint32(0, size);
	out.set(typeBytes(type), 4);
	let at = 8;
	for (const part of content) {
		out.set(part, at);
		at += part.length;
	}
	return out;
}

/** The same box with a 64-bit size, as a large file's boxes may have. */
function largeBox(type: string, content: Uint8Array): Uint8Array {
	const out = new Uint8Array(16 + content.length);
	const view = new DataView(out.buffer);
	view.setUint32(0, 1);
	out.set(typeBytes(type), 4);
	view.setBigUint64(8, BigInt(out.length));
	out.set(content, 16);
	return out;
}

const bytesOf = (value: string) => text.encode(value);
const join = (...parts: Uint8Array[]) => box("join", ...parts).slice(8);
const mp4 = (...boxes: Uint8Array[]) =>
	new File([join(...boxes)], "clip.mov", { type: "video/quicktime" });

const ftyp = box("ftyp", bytesOf("qt  "));
const mdat = box("mdat", bytesOf("FRAMES-0123456789"));
const moov = box(
	"moov",
	box("mvhd", bytesOf("movie-header")),
	box("udta", box("©xyz", bytesOf(LOCATION))),
	box("meta", bytesOf(`com.apple.quicktime.location.ISO6709${LOCATION}`)),
	box("trak", box("tkhd", bytesOf("track-header")), box("udta", bytesOf("iPhone 15"))),
);

async function read(file: File): Promise<string> {
	return new TextDecoder("latin1").decode(await file.arrayBuffer());
}

describe("stripVideoMetadata", () => {
	it("blanks the location and device in the movie and its tracks, keeping every offset", async () => {
		const original = mp4(ftyp, moov, mdat);
		const stripped = await stripVideoMetadata(original);
		const content = await read(stripped);

		expect(stripped.size).toBe(original.size);
		expect(content).not.toContain("41.3794");
		expect(content).not.toContain("iPhone");
		expect(content).not.toContain("udta");
		expect(content.match(/free/g)).toHaveLength(3);
		// What players need is untouched, where it was.
		expect(content.indexOf("FRAMES-0123456789")).toBe(
			(await read(original)).indexOf("FRAMES-0123456789"),
		);
		expect(content).toContain("movie-header");
		expect(content).toContain("track-header");
		expect(stripped.name).toBe("clip.mov");
		expect(stripped.type).toBe("video/quicktime");
	});

	it("finds the movie box at the end of the file, after the frames", async () => {
		const content = await read(await stripVideoMetadata(mp4(ftyp, mdat, moov)));
		expect(content).not.toContain("41.3794");
		expect(content.startsWith(new TextDecoder("latin1").decode(ftyp))).toBe(true);
	});

	it("reads a box with a 64-bit size", async () => {
		const content = await read(
			await stripVideoMetadata(mp4(ftyp, largeBox("mdat", bytesOf("FRAMES")), moov)),
		);
		expect(content).not.toContain("41.3794");
		expect(content).toContain("FRAMES");
	});

	it("leaves a file without a movie box, or one it cannot read, as it is", async () => {
		const noMovie = mp4(ftyp, mdat);
		expect(await stripVideoMetadata(noMovie)).toBe(noMovie);

		const broken = mp4(ftyp, box("moov", bytesOf("\u0000\u0000ÿÿudta")));
		expect(await stripVideoMetadata(broken)).toBe(broken);

		const notVideo = new File([bytesOf("hello")], "a.mp4", { type: "video/mp4" });
		expect(await stripVideoMetadata(notVideo)).toBe(notVideo);
	});
});
