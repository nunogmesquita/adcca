// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { useStepHistory } from "./useStepHistory";

describe("useStepHistory", () => {
	let pushStateMock: MockInstance<History["pushState"]>;
	let replaceStateMock: MockInstance<History["replaceState"]>;

	beforeEach(() => {
		pushStateMock = vi.spyOn(window.history, "pushState").mockImplementation(() => {});
		replaceStateMock = vi.spyOn(window.history, "replaceState").mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("should replace history state with initialStep on mount", () => {
		// Given / When
		renderHook(() =>
			useStepHistory({
				step: "athlete",
				setStep: vi.fn(),
				initialStep: "athlete",
			}),
		);

		// Then
		expect(replaceStateMock).toHaveBeenCalledWith({ step: "athlete", position: 0 }, "");
	});

	it("should push history entry when step advances", () => {
		// Given
		const { rerender } = renderHook(
			({ step }) =>
				useStepHistory({
					step,
					setStep: vi.fn(),
					initialStep: "athlete",
				}),
			{ initialProps: { step: "athlete" as string } },
		);

		pushStateMock.mockClear();

		// When
		rerender({ step: "activities" });

		// Then
		expect(pushStateMock).toHaveBeenCalledWith({ step: "activities", position: 1 }, "");
	});

	it("should not push history on initial render (same step)", () => {
		// Given / When
		renderHook(() =>
			useStepHistory({
				step: "athlete",
				setStep: vi.fn(),
				initialStep: "athlete",
			}),
		);

		// Then — only replaceState for initialization, no pushState
		expect(pushStateMock).not.toHaveBeenCalled();
	});

	it("should call setStep when popstate fires with valid step state", () => {
		// Given
		const setStep = vi.fn();
		renderHook(() =>
			useStepHistory({
				step: "activities",
				setStep,
				initialStep: "athlete",
			}),
		);

		// When — simulate browser back
		act(() => {
			const event = new PopStateEvent("popstate", {
				state: { step: "athlete" },
			});
			window.dispatchEvent(event);
		});

		// Then
		expect(setStep).toHaveBeenCalledWith("athlete");
	});

	it("should not push history when step change is triggered by popstate", () => {
		// Given
		let currentStep = "activities" as string;
		const setStep = vi.fn((s: string) => {
			currentStep = s;
		});

		const { rerender } = renderHook(
			({ step }) =>
				useStepHistory({
					step,
					setStep,
					initialStep: "athlete",
				}),
			{ initialProps: { step: currentStep } },
		);

		pushStateMock.mockClear();

		// When — simulate popstate (browser back)
		act(() => {
			const event = new PopStateEvent("popstate", {
				state: { step: "athlete" },
			});
			window.dispatchEvent(event);
		});

		// Then rerender with the new step (as the page component would do)
		rerender({ step: "athlete" });

		// Should NOT push history since this was triggered by popstate
		expect(pushStateMock).not.toHaveBeenCalled();
	});

	it("should replace history (not push) for exit steps", () => {
		// Given
		const { rerender } = renderHook(
			({ step }) =>
				useStepHistory({
					step,
					setStep: vi.fn(),
					initialStep: "athlete",
					exitSteps: ["uploads", "success"],
				}),
			{ initialProps: { step: "summary" as string } },
		);

		pushStateMock.mockClear();
		replaceStateMock.mockClear();

		// When — transition to an exit step
		rerender({ step: "uploads" });

		// Then — should replace, not push
		expect(replaceStateMock).toHaveBeenCalledWith(
			{ step: "uploads", position: expect.any(Number) },
			"",
		);
		expect(pushStateMock).not.toHaveBeenCalled();
	});

	it("should not call setStep when popstate has no step state", () => {
		// Given
		const setStep = vi.fn();
		renderHook(() =>
			useStepHistory({
				step: "activities",
				setStep,
				initialStep: "athlete",
			}),
		);

		// When — popstate with null state (navigating away from the page)
		act(() => {
			const event = new PopStateEvent("popstate", { state: null });
			window.dispatchEvent(event);
		});

		// Then
		expect(setStep).not.toHaveBeenCalled();
	});

	it("should push history entries for multiple step transitions", () => {
		// Given
		const { rerender } = renderHook(
			({ step }) =>
				useStepHistory({
					step,
					setStep: vi.fn(),
					initialStep: "athlete",
				}),
			{ initialProps: { step: "athlete" as string } },
		);

		pushStateMock.mockClear();

		// When — advance through several steps
		rerender({ step: "activities" });
		rerender({ step: "extra" });
		rerender({ step: "parent" });

		// Then — three pushState calls
		expect(pushStateMock).toHaveBeenCalledTimes(3);
		expect(pushStateMock).toHaveBeenNthCalledWith(1, { step: "activities", position: 1 }, "");
		expect(pushStateMock).toHaveBeenNthCalledWith(2, { step: "extra", position: 2 }, "");
		expect(pushStateMock).toHaveBeenNthCalledWith(3, { step: "parent", position: 3 }, "");
	});

	it("should clean up popstate listener on unmount", () => {
		// Given
		const setStep = vi.fn();
		const removeEventListenerSpy = vi.spyOn(window, "removeEventListener");

		const { unmount } = renderHook(() =>
			useStepHistory({
				step: "athlete",
				setStep,
				initialStep: "athlete",
			}),
		);

		// When
		unmount();

		// Then
		expect(removeEventListenerSpy).toHaveBeenCalledWith("popstate", expect.any(Function));
		removeEventListenerSpy.mockRestore();
	});

	it("scrolls to the top when the step changes, and not on the first render", () => {
		// Given
		const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
		const { rerender } = renderHook(
			({ step }) => useStepHistory({ step, setStep: vi.fn(), initialStep: "athlete" }),
			{ initialProps: { step: "athlete" } },
		);
		expect(scrollTo).not.toHaveBeenCalled();

		// When
		rerender({ step: "parent" });

		// Then
		expect(scrollTo).toHaveBeenCalledWith(0, 0);
	});

	it("lets go of a focused field and takes the page up again if the phone left it behind", () => {
		// Given
		vi.useFakeTimers();
		const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
		const field = document.createElement("input");
		document.body.append(field);
		field.focus();
		const { rerender } = renderHook(
			({ step }) => useStepHistory({ step, setStep: vi.fn(), initialStep: "summary" }),
			{ initialProps: { step: "summary" } },
		);

		// When the step changes while the page is still scrolled down
		Object.defineProperty(window, "scrollY", { value: 900, configurable: true });
		rerender({ step: "uploads" });

		// Then
		expect(document.activeElement).not.toBe(field);
		expect(scrollTo).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(500);
		expect(scrollTo).toHaveBeenCalledTimes(3);

		// And a page that did reach the top is left alone
		Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
		rerender({ step: "done" });
		expect(scrollTo).toHaveBeenCalledTimes(4);
		vi.advanceTimersByTime(500);
		expect(scrollTo).toHaveBeenCalledTimes(4);

		field.remove();
		vi.useRealTimers();
	});

	it("drops the pending checks when the form goes away", () => {
		// Given a step change whose settle checks are still pending
		vi.useFakeTimers();
		const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
		Object.defineProperty(window, "scrollY", { value: 900, configurable: true });
		const { rerender, unmount } = renderHook(
			({ step }) => useStepHistory({ step, setStep: vi.fn(), initialStep: "summary" }),
			{ initialProps: { step: "summary" } },
		);
		rerender({ step: "uploads" });
		expect(scrollTo).toHaveBeenCalledTimes(1);

		// When the form unmounts
		unmount();
		vi.advanceTimersByTime(500);

		// Then none of them runs
		expect(scrollTo).toHaveBeenCalledTimes(1);
		Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
		vi.useRealTimers();
	});

	describe("goBack", () => {
		function setup() {
			const setStep = vi.fn();
			const go = vi.spyOn(window.history, "go").mockImplementation(() => {});
			const view = renderHook(
				({ step }) => useStepHistory({ step, setStep, initialStep: "athlete" }),
				{ initialProps: { step: "athlete" as string } },
			);
			return { ...view, go, setStep };
		}

		it("goes back through history to the previous step", () => {
			// Given
			const { result, rerender, go, setStep } = setup();
			rerender({ step: "parent" });

			// When
			result.current("athlete");

			// Then
			expect(go).toHaveBeenCalledWith(-1);
			expect(setStep).not.toHaveBeenCalled();
		});

		it("skips over steps in between", () => {
			// Given
			const { result, rerender, go } = setup();
			rerender({ step: "parent" });
			rerender({ step: "edition" });
			rerender({ step: "summary" });

			// When
			result.current("parent");

			// Then
			expect(go).toHaveBeenCalledWith(-2);
		});

		it("goes straight to a step this visit never passed through", () => {
			// Given
			const { result, rerender, go, setStep } = setup();
			rerender({ step: "summary" });

			// When
			result.current("parent");

			// Then
			expect(setStep).toHaveBeenCalledWith("parent");
			expect(go).not.toHaveBeenCalled();
		});

		it("still knows the way after the browser moved back", () => {
			// Given
			const { result, rerender, go } = setup();
			rerender({ step: "parent" });
			rerender({ step: "summary" });
			act(() => {
				window.dispatchEvent(
					new PopStateEvent("popstate", { state: { step: "parent", position: 1 } }),
				);
			});
			rerender({ step: "parent" });

			// When
			result.current("athlete");

			// Then
			expect(go).toHaveBeenCalledWith(-1);
		});
	});
});
