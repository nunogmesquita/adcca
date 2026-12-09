// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDLE_TIMEOUT_MS, IDLE_WARNING_MS, LAST_ACTIVITY_KEY, recordActivity } from "./idleSession";
import { useIdleLogout } from "./useIdleLogout";

const NOW = 1_800_000_000_000;
const MINUTE = 60_000;

function press() {
	act(() => {
		window.dispatchEvent(new KeyboardEvent("keydown"));
	});
}

describe("useIdleLogout", () => {
	let onExpire: ReturnType<typeof vi.fn<() => void>>;

	beforeEach(() => {
		vi.useFakeTimers({ now: NOW });
		recordActivity(NOW);
		onExpire = vi.fn<() => void>();
	});

	afterEach(() => {
		vi.useRealTimers();
		localStorage.clear();
	});

	function advance(ms: number) {
		act(() => {
			vi.advanceTimersByTime(ms);
		});
	}

	it("warns a minute before the timeout and signs out at the timeout", () => {
		const { result } = renderHook(() => useIdleLogout(true, onExpire));

		advance(IDLE_TIMEOUT_MS - IDLE_WARNING_MS - 1_000);
		expect(result.current.warningSecondsLeft).toBeNull();

		advance(1_000);
		expect(result.current.warningSecondsLeft).toBe(60);

		advance(30_000);
		expect(result.current.warningSecondsLeft).toBe(30);
		expect(onExpire).not.toHaveBeenCalled();

		advance(30_000);
		expect(onExpire).toHaveBeenCalledOnce();
		expect(result.current.warningSecondsLeft).toBeNull();

		advance(5 * MINUTE);
		expect(onExpire).toHaveBeenCalledOnce();
	});

	it("resets on input, and input during the warning dismisses it", () => {
		const { result } = renderHook(() => useIdleLogout(true, onExpire));

		advance(IDLE_TIMEOUT_MS - 10 * MINUTE);
		press();
		advance(IDLE_TIMEOUT_MS - 10 * MINUTE);
		expect(onExpire).not.toHaveBeenCalled();

		advance(9.5 * MINUTE);
		expect(result.current.warningSecondsLeft).not.toBeNull();
		act(() => {
			window.dispatchEvent(new PointerEvent("pointerdown"));
		});
		expect(result.current.warningSecondsLeft).toBeNull();
		advance(IDLE_TIMEOUT_MS - MINUTE);
		expect(onExpire).not.toHaveBeenCalled();
	});

	it("ignores mouse movement and scrolling", () => {
		renderHook(() => useIdleLogout(true, onExpire));

		advance(IDLE_TIMEOUT_MS / 2);
		act(() => {
			window.dispatchEvent(new MouseEvent("mousemove"));
			window.dispatchEvent(new Event("scroll"));
		});
		advance(IDLE_TIMEOUT_MS / 2);

		expect(onExpire).toHaveBeenCalledOnce();
	});

	it("stayActive resets the clock", () => {
		const { result } = renderHook(() => useIdleLogout(true, onExpire));

		advance(IDLE_TIMEOUT_MS - MINUTE / 2);
		act(() => result.current.stayActive());
		expect(result.current.warningSecondsLeft).toBeNull();
		advance(IDLE_TIMEOUT_MS - MINUTE);

		expect(onExpire).not.toHaveBeenCalled();
	});

	it("signs out on wake when the computer slept past the timeout, even if the first input is a keypress", () => {
		renderHook(() => useIdleLogout(true, onExpire));

		// Asleep: the clock jumps, no timer fires.
		vi.setSystemTime(NOW + 2 * IDLE_TIMEOUT_MS);
		press();

		expect(onExpire).toHaveBeenCalledOnce();
	});

	it("re-checks when the tab becomes visible again", () => {
		renderHook(() => useIdleLogout(true, onExpire));

		vi.setSystemTime(NOW + IDLE_TIMEOUT_MS + MINUTE);
		act(() => {
			document.dispatchEvent(new Event("visibilitychange"));
		});

		expect(onExpire).toHaveBeenCalledOnce();
	});

	it("activity in another tab keeps this tab alive and closes its warning", () => {
		const { result } = renderHook(() => useIdleLogout(true, onExpire));

		advance(IDLE_TIMEOUT_MS - MINUTE / 2);
		expect(result.current.warningSecondsLeft).not.toBeNull();

		act(() => {
			// What the other tab writes; the storage event only fires in the tabs that did not write.
			recordActivity(Date.now());
			window.dispatchEvent(new StorageEvent("storage", { key: LAST_ACTIVITY_KEY }));
		});
		expect(result.current.warningSecondsLeft).toBeNull();
		advance(IDLE_TIMEOUT_MS - MINUTE);

		expect(onExpire).not.toHaveBeenCalled();
	});

	it("does nothing while disabled (signed out)", () => {
		renderHook(() => useIdleLogout(false, onExpire));

		advance(2 * IDLE_TIMEOUT_MS);

		expect(onExpire).not.toHaveBeenCalled();
	});
});
