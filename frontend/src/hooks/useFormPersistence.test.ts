import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFormPersistence } from "./useFormPersistence";

describe("useFormPersistence", () => {
	beforeEach(() => {
		localStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("hydrates state from localStorage on mount", () => {
		const stored = { name: "João", step: "activities" };
		localStorage.setItem("test-form", JSON.stringify(stored));

		const setState = vi.fn();
		renderHook(() => useFormPersistence("test-form", { name: "", step: "athlete" }, setState));

		expect(setState).toHaveBeenCalledWith(stored);
	});

	it("does not call setState if localStorage is empty", () => {
		const setState = vi.fn();
		renderHook(() => useFormPersistence("test-form", { name: "" }, setState));

		expect(setState).not.toHaveBeenCalled();
	});

	it("writes state to localStorage after debounce", () => {
		const state = { name: "Maria", step: "parent" };
		const setState = vi.fn();

		renderHook(() => useFormPersistence("test-form", state, setState));

		// Advance past debounce
		act(() => {
			vi.advanceTimersByTime(600);
		});

		const stored = JSON.parse(localStorage.getItem("test-form") ?? "null");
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

		const stored = JSON.parse(localStorage.getItem("test-form") ?? "null");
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

		expect(localStorage.getItem("test-form")).toBeNull();
	});

	it("handles corrupted JSON gracefully — clears and does not crash", () => {
		localStorage.setItem("test-form", "not valid json{{{");

		const setState = vi.fn();
		// Should not throw
		renderHook(() => useFormPersistence("test-form", { name: "" }, setState));

		expect(setState).not.toHaveBeenCalled();
		expect(localStorage.getItem("test-form")).toBeNull();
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

		expect(JSON.parse(localStorage.getItem("key-a")!)).toEqual(stateA);
		expect(JSON.parse(localStorage.getItem("key-b")!)).toEqual(stateB);
	});

	it("handles localStorage being full gracefully", () => {
		const setState = vi.fn();
		const state = { name: "Test" };

		// Mock setItem to throw (simulating QuotaExceededError)
		const originalSetItem = localStorage.setItem.bind(localStorage);
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new DOMException("QuotaExceededError");
		});

		// Should not throw
		renderHook(() => useFormPersistence("test-form", state, setState));

		act(() => {
			vi.advanceTimersByTime(600);
		});

		// Nothing was persisted because storage is full
		expect(localStorage.getItem("test-form")).toBeNull();

		// Restore
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(originalSetItem);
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

		expect(localStorage.getItem("test-form")).toBeNull();
	});
});
