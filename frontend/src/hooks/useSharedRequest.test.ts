// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { sharedRequest, useSharedRequest } from "./useSharedRequest";

it("asks once for everyone, and has the answer at once for the next to ask", async () => {
	const fetch = vi.fn().mockResolvedValue("2026/2027");
	const season = sharedRequest(fetch);
	const [first, second] = [1, 2].map(() => renderHook(() => useSharedRequest(season)));
	expect(first?.result.current).toEqual({ data: null, loading: true });
	await waitFor(() => expect(first?.result.current.data).toBe("2026/2027"));
	await waitFor(() => expect(second?.result.current.data).toBe("2026/2027"));

	const later = renderHook(() => useSharedRequest(season));
	expect(later.result.current).toEqual({ data: "2026/2027", loading: false });
	expect(fetch).toHaveBeenCalledTimes(1);
});

it("does not keep a failure: the next to ask tries again", async () => {
	const fetch = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue("2026/2027");
	const season = sharedRequest(fetch);
	const first = renderHook(() => useSharedRequest(season));
	await waitFor(() => expect(first.result.current).toEqual({ data: null, loading: false }));

	const second = renderHook(() => useSharedRequest(season));
	await waitFor(() => expect(second.result.current.data).toBe("2026/2027"));
});
