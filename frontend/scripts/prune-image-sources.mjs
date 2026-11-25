#!/usr/bin/env node
// Removes from dist/ the original photos that have resized WebP copies (src/data/imageManifest.json)
// and are heavier than LIMIT. The site only links the copies; the originals (some 14 MB) stay in
// public/ as the sources for `npm run images`, but are not published.
import { readFileSync, rmSync, statSync } from "node:fs";
import { resolve } from "node:path";

const LIMIT = 1024 * 1024;
const dist = resolve(process.cwd(), "dist");
const manifest = JSON.parse(readFileSync(resolve(process.cwd(), "src", "data", "imageManifest.json"), "utf8"));

let removed = 0;
for (const source of Object.keys(manifest)) {
	const file = resolve(dist, `.${source}`);
	try {
		if (statSync(file).size > LIMIT) {
			rmSync(file);
			removed++;
		}
	} catch {
		// Not copied into dist: nothing to prune.
	}
}
console.log(`[prune-image-sources] removed ${removed} original photo(s) over ${LIMIT / 1024 / 1024} MB`);
