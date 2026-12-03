// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useWakeLock } from "./useWakeLock";

function fakeSentinel() {
	const listeners: (() => void)[] = [];
	return {
		addEventListener: (_: string, listener: () => void) => listeners.push(listener),
		release: vi.fn().mockResolvedValue(undefined),
		drop: () => {
			for (const listener of listeners) listener();
		},
	};
}

function install(request: () => Promise<unknown>) {
	Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
}

afterEach(() => {
	Reflect.deleteProperty(navigator, "wakeLock");
});

describe("useWakeLock", () => {
	it("does nothing where the browser has no wake lock", () => {
		expect(() => renderHook(() => useWakeLock(true))).not.toThrow();
	});

	it("takes the lock only while active, and lets go after", async () => {
		const sentinel = fakeSentinel();
		const request = vi.fn().mockResolvedValue(sentinel);
		install(request);
		const { rerender, unmount } = renderHook(({ on }) => useWakeLock(on), {
			initialProps: { on: false },
		});
		expect(request).not.toHaveBeenCalled();
		rerender({ on: true });
		await waitFor(() => expect(request).toHaveBeenCalledWith("screen"));
		await act(async () => {
			await Promise.resolve();
		});
		unmount();
		expect(sentinel.release).toHaveBeenCalled();
	});

	it("takes it again when the page comes back", async () => {
		const first = fakeSentinel();
		const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValue(fakeSentinel());
		install(request);
		renderHook(() => useWakeLock(true));
		await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
		await act(async () => {
			await Promise.resolve();
			first.drop();
			document.dispatchEvent(new Event("visibilitychange"));
		});
		await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
	});

	it("carries on when the browser refuses", async () => {
		const request = vi.fn().mockRejectedValue(new Error("low battery"));
		install(request);
		renderHook(() => useWakeLock(true));
		await waitFor(() => expect(request).toHaveBeenCalled());
	});
});
