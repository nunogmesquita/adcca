import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Testing Library only unmounts by itself when vitest globals are on, and they are off here. Without
// this, rendered hooks keep their timers and syncs running into later tests and past the file's
// teardown, where React then fails with "window is not defined".
afterEach(() => cleanup());

// No test reaches the network. An unmocked fetch fails at once, as it would offline, and the test
// that made it fails too, naming the URL, so a screen's hidden calls are mocked on purpose. A test
// that wants fetch mocks the API function or stubs fetch.
const unmockedFetches: string[] = [];
globalThis.fetch = (input: RequestInfo | URL) => {
	const url = input instanceof Request ? input.url : String(input);
	unmockedFetches.push(url);
	return Promise.reject(new TypeError(`fetch failed: tests must not reach the network (${url})`));
};
afterEach(() => {
	const urls = unmockedFetches.splice(0);
	if (urls.length > 0) throw new Error(`Unmocked fetch: ${urls.join(", ")}`);
});

// Pages remember the chosen season for the tab; each test starts without one.
afterEach(() => globalThis.sessionStorage?.clear());

// jsdom has no ResizeObserver. Nothing changes size in it, so this one never calls back.
global.ResizeObserver = class ResizeObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
};

// jsdom has no matchMedia. Default to "nothing matches" (a wide, light-scheme screen); a test that
// cares stubs its own.
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
	window.matchMedia = (query: string): MediaQueryList => ({
		matches: false,
		media: query,
		onchange: null,
		addEventListener: () => {},
		removeEventListener: () => {},
		addListener: () => {},
		removeListener: () => {},
		dispatchEvent: () => false,
	});
}

// jsdom does not lay anything out, so it has no scrolling; components that scroll (to the first
// problem field, to the top on a step change) would otherwise throw or log "not implemented".
if (typeof window !== "undefined") {
	Element.prototype.scrollIntoView = () => {};
	window.scrollTo = () => {};
}
