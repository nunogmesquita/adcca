// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchActiveSeason = vi.fn();
const fetchSchedulesContent = vi.fn();
const FALLBACK = { discounts: [], infoItems: [] };

// "@/api/client" and "../api/client" are the same module, so one mock serves both hooks.
vi.mock("@/api/client", () => ({
	fetchActiveSeason: () => fetchActiveSeason(),
	fetchSchedulesContent: () => fetchSchedulesContent(),
	SCHEDULES_CONTENT_FALLBACK: FALLBACK,
}));

// Both hooks cache at module level; load a fresh copy per test.
beforeEach(() => {
	vi.resetModules();
	fetchActiveSeason.mockReset();
	fetchSchedulesContent.mockReset();
});

describe("useActiveSeason", () => {
	it("asks again after a failed request instead of caching the failure", async () => {
		const { useActiveSeason } = await import("./useActiveSeason");
		fetchActiveSeason
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValueOnce({ name: "2026/2027" });

		const first = renderHook(() => useActiveSeason());
		await waitFor(() => expect(first.result.current.loading).toBe(false));
		expect(first.result.current.season).toBeNull();

		const second = renderHook(() => useActiveSeason());
		await waitFor(() => expect(second.result.current.season).toBe("2026/2027"));
		expect(fetchActiveSeason).toHaveBeenCalledTimes(2);
	});
});

describe("useSchedulesContent", () => {
	it("shows the fallback after a failure but fetches again next time", async () => {
		const { useSchedulesContent } = await import("./useSchedulesContent");
		const real = { discounts: [{ label: "Irmãos", percentage: 10 }], infoItems: [] };
		fetchSchedulesContent.mockResolvedValueOnce(FALLBACK).mockResolvedValueOnce(real);

		const first = renderHook(() => useSchedulesContent());
		await waitFor(() => expect(first.result.current.loading).toBe(false));
		expect(first.result.current.content).toBe(FALLBACK);

		const second = renderHook(() => useSchedulesContent());
		await waitFor(() => expect(second.result.current.content).toEqual(real));
		expect(fetchSchedulesContent).toHaveBeenCalledTimes(2);
	});
});
