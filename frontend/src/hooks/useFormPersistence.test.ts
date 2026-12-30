// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFormPersistence } from "./useFormPersistence";

describe("useFormPersistence", () => {
	beforeEach(() => {
		sessionStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("hydrates state from sessionStorage on mount", () => {
		const stored = { name: "João", step: "activities" };
		sessionStorage.setItem("test-form", JSON.stringify(stored));

		const setState = vi.fn();
		renderHook(() => useFormPersistence("test-form", { name: "", step: "athlete" }, setState));

		expect(setState).toHaveBeenCalledWith(stored);
	});

	it("does not call setState if sessionStorage is empty", () => {
		const setState = vi.fn();
		renderHook(() => useFormPersistence("test-form", { name: "" }, setState));

		expect(setState).not.toHaveBeenCalled();
	});

	it("writes state to sessionStorage after debounce", () => {
		const state = { name: "Maria", step: "parent" };
		const setState = vi.fn();

		renderHook(() => useFormPersistence("test-form", state, setState));

		// Advance past debounce
		act(() => {
			vi.advanceTimersByTime(600);
		});

		const stored = JSON.parse(sessionStorage.getItem("test-form") ?? "null");
		expect(stored).toEqual(state);
	});

	it("debounces writes — only last state is persisted", () => {
		const setState = vi.fn();

		const { rerender } = renderHook(
			({ state }) => useFormPersistence("test-form", state, setState),
			{ initialProps: { state: { name: "A" } } },
		);

		// Rapidly update state
		rerender({ state: { name: "B" } });
		rerender({ state: { name: "C" } });

		act(() => {
			vi.advanceTimersByTime(600);
		});

		const stored = JSON.parse(sessionStorage.getItem("test-form") ?? "null");
		expect(stored).toEqual({ name: "C" });
	});

	it("clearPersistedState removes key and cancels pending writes", () => {
		const state = { name: "Test" };
		const setState = vi.fn();

		const { result } = renderHook(() => useFormPersistence("test-form", state, setState));

		// Don't flush debounce yet — clear first
		act(() => {
			result.current.clearPersistedState();
		});

		// Flush timers — should NOT write since cleared
		act(() => {
			vi.advanceTimersByTime(600);
		});

		expect(sessionStorage.getItem("test-form")).toBeNull();
	});

	it("handles corrupted JSON gracefully — clears and does not crash", () => {
		sessionStorage.setItem("test-form", "not valid json{{{");

		const setState = vi.fn();
		// Should not throw
		renderHook(() => useFormPersistence("test-form", { name: "" }, setState));

		expect(setState).not.toHaveBeenCalled();
		expect(sessionStorage.getItem("test-form")).toBeNull();
	});

	it("uses different keys independently", () => {
		const stateA = { form: "A" };
		const stateB = { form: "B" };
		const setStateA = vi.fn();
		const setStateB = vi.fn();

		renderHook(() => useFormPersistence("key-a", stateA, setStateA));
		renderHook(() => useFormPersistence("key-b", stateB, setStateB));

		act(() => {
			vi.advanceTimersByTime(600);
		});

		expect(JSON.parse(sessionStorage.getItem("key-a")!)).toEqual(stateA);
		expect(JSON.parse(sessionStorage.getItem("key-b")!)).toEqual(stateB);
	});

	it("handles sessionStorage being full gracefully", () => {
		const setState = vi.fn();
		const state = { name: "Test" };

		// A storage whose writes fail (QuotaExceededError)
		const setItem = vi.fn(() => {
			throw new DOMException("QuotaExceededError");
		});
		vi.stubGlobal("sessionStorage", { getItem: () => null, setItem, removeItem: vi.fn() });

		// Should not throw
		renderHook(() => useFormPersistence("test-form", state, setState));

		act(() => {
			vi.advanceTimersByTime(600);
		});

		// The write was attempted and its failure swallowed
		expect(setItem).toHaveBeenCalled();

		vi.unstubAllGlobals();
	});

	it("neither restores nor saves when there is nothing to keep", () => {
		const stored = JSON.stringify({ name: "Ana" });
		sessionStorage.setItem("test-form", stored);
		const setState = vi.fn();

		renderHook(() =>
			useFormPersistence("test-form", { name: "Rui" }, setState, { enabled: false }),
		);
		act(() => {
			vi.advanceTimersByTime(600);
		});

		expect(setState).not.toHaveBeenCalled();
		expect(sessionStorage.getItem("test-form")).toBe(stored);
	});

	it("cleans up timeout on unmount", () => {
		const setState = vi.fn();
		const state = { name: "Test" };

		const { unmount } = renderHook(() => useFormPersistence("test-form", state, setState));

		unmount();

		// Advance timers — nothing should be written after unmount
		act(() => {
			vi.advanceTimersByTime(600);
		});

		expect(sessionStorage.getItem("test-form")).toBeNull();
	});
});
