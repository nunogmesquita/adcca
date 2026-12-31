/**
 * The coach panel as kept on the device, so it opens with no network. Every file of the build is
 * kept, visited or not, because a coach may first need a page at a venue with no signal. Nothing
 * that comes from the API is.
 */

/** Each file of the build by its path, with the SHA-256 the browser checks its content against. */
export type AppFiles = ReadonlyMap<string, string>;

const APP_CACHE = "adcca-app";
const DOWNLOADS_AT_ONCE = 6;

const FONT_CACHE = "google-fonts";
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];
const MAX_FONT_FILES = 20;

/** Where a file is kept. A new version of it gets its own place and leaves the one in use alone. */
const keyOf = (path: string, integrity: string) =>
	`${location.origin}${path}?v=${encodeURIComponent(integrity)}`;

/**
 * Downloads the files that are not on the device yet. One that is missing, or is not exactly what
 * was built (a release still being published, say), fails the whole save: the version before stays
 * in use, and the browser tries again the next time the panel opens.
 */
export async function saveApp(files: AppFiles): Promise<void> {
	const cache = await caches.open(APP_CACHE);
	const here = new Set((await cache.keys()).map((request) => request.url));
	const missing = [...files].filter(([path, integrity]) => !here.has(keyOf(path, integrity)));
	const download = async () => {
		for (let file = missing.pop(); file; file = missing.pop()) {
			const [path, integrity] = file;
			const response = await fetch(path, {
				integrity,
				// Files in assets/ are named after their content, so a copy the browser has will do.
				cache: path.startsWith("/assets/") ? "default" : "no-cache",
			});
			if (!response.ok) throw new Error(`${path} answered ${response.status}`);
			await cache.put(keyOf(path, integrity), response);
		}
	};
	await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, download));
}

/** Deletes the files of earlier versions, once this one is in use. */
export async function forgetOldVersions(files: AppFiles): Promise<void> {
	const cache = await caches.open(APP_CACHE);
	const current = new Set([...files].map(([path, integrity]) => keyOf(path, integrity)));
	const old = (await cache.keys()).filter((request) => !current.has(request.url));
	await Promise.all(old.map((request) => cache.delete(request)));

	// Until January 2027 the Workbox library did this job, with its own cache and database.
	const left = (await caches.keys()).filter((name) => name.startsWith("workbox-precache"));
	await Promise.all(left.map((name) => caches.delete(name)));
	indexedDB.deleteDatabase("workbox-expiration");
}

/**
 * The answer to a request of the panel, or null to leave it to the browser. Every address of the
 * panel opens index.html, the build's files come from the device, and so do the fonts once they
 * have loaded.
 */
export function answer(request: Request, files: AppFiles): Promise<Response> | null {
	if (request.method !== "GET") return null;
	const url = new URL(request.url);
	if (FONT_HOSTS.includes(url.hostname)) return font(request.url);
	if (url.origin !== location.origin) return null;
	const path = request.mode === "navigate" ? "/index.html" : url.pathname;
	const integrity = files.get(path);
	return integrity ? savedFile(keyOf(path, integrity), request) : null;
}

/** What the device keeps there. A copy it cannot read counts as none, so the site is asked. */
const keptIn = (cacheName: string, key: string) =>
	caches
		.open(cacheName)
		.then((cache) => cache.match(key, { ignoreVary: true }))
		.catch(() => undefined);

async function savedFile(key: string, request: Request): Promise<Response> {
	return (await keptIn(APP_CACHE, key)) ?? fetch(request);
}

async function font(url: string): Promise<Response> {
	const kept = await keptIn(FONT_CACHE, url);
	if (kept) return kept;
	// Asked for as "cors", or the browser would not say whether the answer was a font or an error.
	const response = await fetch(url, { mode: "cors", credentials: "omit" });
	// With no room left the font still shows; it just is not kept.
	if (response.ok) await keepFont(url, response.clone()).catch(() => undefined);
	return response;
}

async function keepFont(url: string, response: Response): Promise<void> {
	const cache = await caches.open(FONT_CACHE);
	await cache.put(url, response);
	const kept = await cache.keys();
	const oldest = kept.slice(0, Math.max(0, kept.length - MAX_FONT_FILES));
	await Promise.all(oldest.map((request) => cache.delete(request)));
}
