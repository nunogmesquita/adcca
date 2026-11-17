import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// Pages remember the chosen season for the tab; each test starts without one.
afterEach(() => sessionStorage.clear());

// Mock ResizeObserver for Recharts ResponsiveContainer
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
Element.prototype.scrollIntoView = () => {};
window.scrollTo = () => {};
