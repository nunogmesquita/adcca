// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue } from "./useDebouncedValue";

afterEach(() => vi.useRealTimers());

describe("useDebouncedValue", () => {
	it("hands back the first value at once and later ones after a pause", () => {
		vi.useFakeTimers();
		const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 250), {
			initialProps: { value: "a" },
		});
		expect(result.current).toBe("a");

		rerender({ value: "ab" });
		rerender({ value: "abc" });
		act(() => vi.advanceTimersByTime(249));
		expect(result.current).toBe("a");

		act(() => vi.advanceTimersByTime(1));
		expect(result.current).toBe("abc");
	});
});
