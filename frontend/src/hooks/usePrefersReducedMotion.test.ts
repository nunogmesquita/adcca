// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

afterEach(() => {
	vi.unstubAllGlobals();
});

function stubMatchMedia(initial: boolean) {
	const listeners = new Set<() => void>();
	const mql = {
		matches: initial,
		addEventListener: (_: string, fn: () => void) => listeners.add(fn),
		removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
	};
	vi.stubGlobal("matchMedia", () => mql);
	return {
		set(value: boolean) {
			mql.matches = value;
			for (const fn of listeners) fn();
		},
	};
}

describe("usePrefersReducedMotion", () => {
	it("is false where matchMedia is unavailable", () => {
		vi.stubGlobal("matchMedia", undefined);
		const { result } = renderHook(() => usePrefersReducedMotion());
		expect(result.current).toBe(false);
	});

	it("follows the system setting as it changes", () => {
		const media = stubMatchMedia(true);
		const { result } = renderHook(() => usePrefersReducedMotion());
		expect(result.current).toBe(true);

		act(() => media.set(false));
		expect(result.current).toBe(false);
	});
});
