import { answer, forgetOldVersions, saveApp } from "./savedApp";

declare const self: ServiceWorkerGlobalScope;
/** The files of the build, put here by scripts/build-service-worker.mjs. */
declare const __APP_FILES__: [path: string, integrity: string][];

const files = new Map(__APP_FILES__);

// A new release takes over at once, but a page that is open only gets it the next time it loads,
// so nothing ever reloads under a coach in the middle of a game.
self.addEventListener("install", (event) => {
	event.waitUntil(saveApp(files).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
	event.waitUntil(forgetOldVersions(files).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
	const response = answer(event.request, files);
	if (response) event.respondWith(response);
});
