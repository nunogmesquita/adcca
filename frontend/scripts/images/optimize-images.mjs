#!/usr/bin/env node
// Generates resized WebP copies of the site's photos and the crest, and a manifest the
// ResponsiveImage component reads to build srcset/sizes and reserve the image's space.
//
//   public/images/futsal/futsal6.jpeg -> futsal6-640.webp, futsal6-1280.webp, futsal6-1920.webp
//   public/images/logo-adcca.png      -> logo-adcca-96.webp, logo-adcca-192.webp, logo-adcca-384.webp
//
// Run it after adding or replacing a photo:  npm run images   (in frontend/)
// The image library is installed here, by that command, so nothing that builds the site carries it.
// Outputs are committed; existing ones newer than their source are skipped.
// public/images/email is left alone: the backend's emails link to those files directly.

import { readdir, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import sharp from "sharp";

const ROOT = resolve(process.cwd(), "public");
const IMAGES = join(ROOT, "images");
const MANIFEST = resolve(process.cwd(), "src", "data", "imageManifest.json");

const PHOTO_WIDTHS = [640, 1280, 1920];
const CREST_WIDTHS = [96, 192, 384];
const SOURCE_EXT = new Set([".jpg", ".jpeg", ".png"]);
const SKIP_DIRS = new Set(["email"]);
// Generated files look like "<name>-<width>.webp"; never treat them as sources.
const GENERATED = /-\d+\.webp$/;

async function* walk(dir) {
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (!SKIP_DIRS.has(entry.name)) yield* walk(path);
		} else if (SOURCE_EXT.has(extname(entry.name).toLowerCase()) && !GENERATED.test(entry.name)) {
			yield path;
		}
	}
}

async function isFresh(output, sourceMtime) {
	try {
		return (await stat(output)).mtimeMs >= sourceMtime;
	} catch {
		return false;
	}
}

async function processImage(source) {
	const isCrest = basename(source) === "logo-adcca.png";
	const targets = isCrest ? CREST_WIDTHS : PHOTO_WIDTHS;
	const meta = await sharp(source).metadata();
	// EXIF orientations 5–8 swap width and height once the image is rotated upright.
	const swapped = (meta.orientation ?? 1) >= 5;
	const width = swapped ? meta.height : meta.width;
	const height = swapped ? meta.width : meta.height;

	// Never upscale; a photo narrower than the smallest target gets a single copy at its own width.
	let widths = targets.filter((w) => w <= width);
	if (widths.length === 0) widths = [width];

	const { mtimeMs } = await stat(source);
	const stem = join(dirname(source), basename(source, extname(source)));
	for (const w of widths) {
		const output = `${stem}-${w}.webp`;
		if (await isFresh(output, mtimeMs)) continue;
		await sharp(source)
			.rotate()
			.resize({ width: w, withoutEnlargement: true })
			.webp({ quality: isCrest ? 90 : 78, alphaQuality: 100 })
			.toFile(output);
	}

	return [`/${relative(ROOT, source)}`, { widths, ratio: Number((width / height).toFixed(4)) }];
}

const entries = [];
for await (const source of walk(IMAGES)) {
	entries.push(await processImage(source));
	process.stdout.write(".");
}
entries.sort(([a], [b]) => a.localeCompare(b));
await writeFile(MANIFEST, `${JSON.stringify(Object.fromEntries(entries), null, "\t")}\n`);
console.log(`\n[optimize-images] ${entries.length} images -> ${relative(process.cwd(), MANIFEST)}`);
