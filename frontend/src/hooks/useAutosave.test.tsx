import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, NetworkError } from "@/api/http";
import { AUTOSAVE_DELAY_MS, AUTOSAVE_RETRY_MS, useAutosave } from "./useAutosave";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const same = (a: string, b: string) => a === b;

function start(save: (value: string) => Promise<void>, enabled = true) {
	const hook = renderHook(
		({ value }: { value: string }) => useAutosave({ value, same, save, enabled }),
		{ initialProps: { value: "a" } },
	);
	act(() => hook.result.current.reset("a"));
	return hook;
}
const wait = (ms = AUTOSAVE_DELAY_MS) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("useAutosave", () => {
	it("saves once after the changes pause", async () => {
		const save = vi.fn().mockResolvedValue(undefined);
		const { result, rerender } = start(save);
		await wait();
		expect(save).not.toHaveBeenCalled();
		rerender({ value: "ab" });
		expect(result.current.status).toBe("waiting");
		await wait(AUTOSAVE_DELAY_MS / 2);
		rerender({ value: "abc" });
		await wait();
		expect(save.mock.calls).toEqual([["abc"]]);
		expect(result.current.status).toBe("saved");
	});

	it("never runs two saves at once, and saves what changed meanwhile", async () => {
		let finish = () => {};
		const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
		const { result, rerender } = start(save);
		rerender({ value: "b" });
		await wait();
		rerender({ value: "c" });
		await wait();
		expect(save).toHaveBeenCalledTimes(1);
		await act(async () => finish());
		expect(save.mock.calls).toEqual([["b"], ["c"]]);
		await act(async () => finish());
		expect(result.current.status).toBe("saved");
	});

	it("saves at once when the page is left, and nothing when nothing changed", async () => {
		const save = vi.fn().mockResolvedValue(undefined);
		start(save).unmount();
		expect(save).not.toHaveBeenCalled();
		const { rerender, unmount } = start(save);
		rerender({ value: "b" });
		unmount();
		expect(save).toHaveBeenCalledWith("b");
	});

	it("stops after a conflict until it is told what is stored", async () => {
		const save = vi.fn().mockRejectedValue(new ApiError("Alterado", 409));
		const { result, rerender } = start(save);
		rerender({ value: "b" });
		await wait();
		expect(result.current.status).toBe("conflict");
		rerender({ value: "c" });
		await wait(AUTOSAVE_RETRY_MS * 2);
		expect(save).toHaveBeenCalledTimes(1);
		save.mockResolvedValue(undefined);
		act(() => result.current.reset("z"));
		rerender({ value: "d" });
		await wait();
		expect(save).toHaveBeenLastCalledWith("d");
	});

	it("tries again by itself when the connection failed, but not when the server refused", async () => {
		const save = vi.fn().mockRejectedValueOnce(new NetworkError()).mockResolvedValue(undefined);
		const { result, rerender } = start(save);
		rerender({ value: "b" });
		await wait();
		expect(result.current.status).toBe("failed");
		await wait(AUTOSAVE_RETRY_MS);
		expect(result.current.status).toBe("saved");

		save.mockRejectedValue(new ApiError("Inválido", 400));
		rerender({ value: "c" });
		await wait();
		await wait(AUTOSAVE_RETRY_MS * 2);
		expect(result.current.status).toBe("failed");
		expect(save).toHaveBeenCalledTimes(3);
	});

	it("saves nothing while paused or off", async () => {
		const save = vi.fn().mockResolvedValue(undefined);
		const { result, rerender } = start(save);
		await act(() => result.current.pause());
		rerender({ value: "b" });
		await wait();
		expect(save).not.toHaveBeenCalled();
		await act(() => result.current.resume());
		expect(save).toHaveBeenCalledWith("b");

		const off = vi.fn();
		const { rerender: change } = start(off, false);
		change({ value: "b" });
		await wait();
		expect(off).not.toHaveBeenCalled();
	});
});
