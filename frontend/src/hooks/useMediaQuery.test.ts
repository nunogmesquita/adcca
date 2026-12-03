// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMediaQuery } from "./useMediaQuery";

const original = window.matchMedia;

afterEach(() => {
	window.matchMedia = original;
});

/** A controllable matchMedia: flip `matches` and fire the change listeners. */
function fakeMatchMedia(initial: boolean) {
	let matches = initial;
	const listeners = new Set<() => void>();
	window.matchMedia = vi.fn(
		(query: string) =>
			({
				get matches() {
					return matches;
				},
				media: query,
				addEventListener: (_: string, l: () => void) => listeners.add(l),
				removeEventListener: (_: string, l: () => void) => listeners.delete(l),
			}) as unknown as MediaQueryList,
	);
	return {
		set(next: boolean) {
			matches = next;
			for (const l of listeners) l();
		},
		listeners,
	};
}

describe("useMediaQuery", () => {
	it("reports the current match", () => {
		// Given
		fakeMatchMedia(true);

		// When
		const { result } = renderHook(() => useMediaQuery("(max-width: 767px)"));

		// Then
		expect(result.current).toBe(true);
	});

	it("follows changes, such as a phone being rotated", () => {
		// Given
		const media = fakeMatchMedia(false);
		const { result } = renderHook(() => useMediaQuery("(max-width: 767px)"));

		// When
		act(() => media.set(true));

		// Then
		expect(result.current).toBe(true);
	});

	it("stops listening once unmounted", () => {
		// Given
		const media = fakeMatchMedia(false);
		const { unmount } = renderHook(() => useMediaQuery("(max-width: 767px)"));

		// When
		unmount();

		// Then
		expect(media.listeners.size).toBe(0);
	});
});
