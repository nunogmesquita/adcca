// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useAsync } from "./useAsync";

describe("useAsync", () => {
	it("goes from loading to ready with the result", async () => {
		// Given
		const load = vi.fn().mockResolvedValue(42);

		// When
		const { result } = renderHook(() => useAsync(load, []));

		// Then
		expect(result.current.status).toBe("loading");
		await waitFor(() => expect(result.current.status).toBe("ready"));
		expect(result.current.data).toBe(42);
	});

	it("reports a failure and loads again on reload", async () => {
		// Given
		const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("ok");
		const { result } = renderHook(() => useAsync(load, []));
		await waitFor(() => expect(result.current.status).toBe("error"));

		// When
		act(() => result.current.reload());

		// Then
		await waitFor(() => expect(result.current.data).toBe("ok"));
		expect(load).toHaveBeenCalledTimes(2);
	});

	it("refreshes with the old answer showing until the new one arrives", async () => {
		// Given
		let resolveNew: (v: string) => void = () => {};
		const load = vi
			.fn()
			.mockResolvedValueOnce("old")
			.mockReturnValueOnce(new Promise<string>((r) => (resolveNew = r)))
			.mockResolvedValueOnce("other");
		const { result, rerender } = renderHook(({ key }) => useAsync(load, [key]), {
			initialProps: { key: 1 },
		});
		await waitFor(() => expect(result.current.data).toBe("old"));

		// When / Then
		act(() => result.current.refresh());
		expect(result.current).toMatchObject({ status: "ready", data: "old" });
		await act(async () => resolveNew("new"));
		expect(result.current.data).toBe("new");

		// Then: loading something else hides it as usual
		rerender({ key: 2 });
		expect(result.current).toMatchObject({ status: "loading", data: null });
		await waitFor(() => expect(result.current.data).toBe("other"));
	});

	it("drops an answer that arrives after a newer request", async () => {
		// Given: the first request is slow, the second fast
		let resolveSlow: (v: string) => void = () => {};
		const load = vi
			.fn()
			.mockReturnValueOnce(new Promise<string>((r) => (resolveSlow = r)))
			.mockResolvedValueOnce("new");
		const { result, rerender } = renderHook(({ key }) => useAsync(load, [key]), {
			initialProps: { key: 1 },
		});

		// When
		rerender({ key: 2 });
		await waitFor(() => expect(result.current.data).toBe("new"));
		await act(async () => resolveSlow("old"));

		// Then
		expect(result.current.data).toBe("new");
	});

	it("takes what a save answered in place of what was loaded", async () => {
		// Given
		const { result } = renderHook(() => useAsync(async () => ["a"], []));
		await waitFor(() => expect(result.current.data).toEqual(["a"]));

		// When / Then
		act(() => result.current.setData((list) => [...list, "b"]));
		expect(result.current.data).toEqual(["a", "b"]);
		act(() => result.current.setData(["c"]));
		expect(result.current.data).toEqual(["c"]);
	});

	it("waits while disabled", () => {
		// Given
		const load = vi.fn().mockResolvedValue(1);

		// When
		const { result } = renderHook(() => useAsync(load, [], false));

		// Then
		expect(load).not.toHaveBeenCalled();
		expect(result.current.status).toBe("loading");
	});
});
