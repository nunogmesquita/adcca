import "@testing-library/jest-dom/vitest";

// Mock ResizeObserver for Recharts ResponsiveContainer
global.ResizeObserver = class ResizeObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
};

// Node 25+ ships an experimental global localStorage that shadows jsdom's and is unusable without
// --localstorage-file. Fall back to an in-memory Storage there; jsdom's is kept when it works (CI).
if (typeof globalThis.localStorage?.setItem !== "function") {
	const data = new Map<string, string>();
	const memoryStorage: Storage = {
		get length() {
			return data.size;
		},
		clear: () => data.clear(),
		getItem: (key) => data.get(key) ?? null,
		key: (index) => [...data.keys()][index] ?? null,
		removeItem: (key) => {
			data.delete(key);
		},
		setItem: (key, value) => {
			data.set(key, String(value));
		},
	};
	Object.defineProperty(globalThis, "localStorage", { value: memoryStorage, configurable: true });
}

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
Element.prototype.scrollIntoView = () => {};
window.scrollTo = () => {};
