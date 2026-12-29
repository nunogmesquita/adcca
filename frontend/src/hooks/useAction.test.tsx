import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useAction } from "./useAction";

describe("useAction", () => {
	it("is busy while the work runs, and says it was done", async () => {
		const { result } = renderHook(() => useAction());
		let finish: () => void = () => undefined;
		let done: Promise<boolean> = Promise.resolve(false);
		act(() => {
			done = result.current.run(
				() =>
					new Promise<void>((resolve) => {
						finish = resolve;
					}),
			);
		});
		expect(result.current.busy).toBe(true);
		await act(async () => {
			finish();
			expect(await done).toBe(true);
		});
		expect(result.current.busy).toBe(false);
	});

	it("says why the work failed, and forgets it on the next try", async () => {
		const { result } = renderHook(() => useAction("Não foi possível guardar."));
		await act(async () => {
			expect(await result.current.run(() => Promise.reject(new Error("Já existe.")))).toBe(false);
		});
		expect(result.current.error).toBe("Já existe.");
		await act(async () => {
			await result.current.run(() => undefined);
		});
		expect(result.current.error).toBeNull();
	});

	it("has its own words for a failure without a reason", async () => {
		const { result } = renderHook(() => useAction("Não foi possível guardar."));
		const bug = () => Promise.reject(new TypeError("x is undefined"));
		await act(async () => {
			await result.current.run(bug);
		});
		expect(result.current.error).toBe("Não foi possível guardar.");
		await act(async () => {
			await result.current.run(bug, "Não foi possível apagar.");
		});
		expect(result.current.error).toBe("Não foi possível apagar.");
	});
});
