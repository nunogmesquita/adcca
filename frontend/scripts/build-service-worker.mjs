#!/usr/bin/env node
// Writes dist/sw.js, which keeps the coach panel on the device (src/service-worker), with the list
// of the files to keep and what is in each. Runs after everything else that changes dist/.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";

const dist = resolve(process.cwd(), "dist");
const assets = readdirSync(resolve(dist, "assets")).sort();
const paths = ["/index.html", "/images/logo-adcca.png", ...assets.map((name) => `/assets/${name}`)];
const files = paths.map((path) => {
	const content = readFileSync(resolve(dist, `.${path}`));
	return [path, `sha256-${createHash("sha256").update(content).digest("base64")}`];
});

await build({
	configFile: false,
	publicDir: false,
	logLevel: "warn",
	define: { __APP_FILES__: JSON.stringify(files) },
	build: {
		outDir: dist,
		emptyOutDir: false,
		lib: {
			entry: resolve(process.cwd(), "src/service-worker/sw.ts"),
			formats: ["iife"],
			name: "serviceWorker",
			fileName: () => "sw.js",
		},
	},
});
console.log(`[build-service-worker] dist/sw.js keeps ${files.length} files for use with no network`);
