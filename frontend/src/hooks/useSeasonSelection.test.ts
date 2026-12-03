// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchSeasons, type Season } from "@/api/seasons";
import { useSeasonSelection } from "@/hooks/useSeasonSelection";

vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn(),
}));

const mockedFetchSeasons = vi.mocked(fetchSeasons);

const SEASONS: Season[] = [
	{ id: "1", name: "2026/2027", active: true },
	{ id: "2", name: "2025/2026", active: false },
	{ id: "3", name: "2024/2025", active: false },
];

afterEach(() => {
	vi.clearAllMocks();
});

describe("useSeasonSelection", () => {
	it("defaults the selection to the active season once loaded", async () => {
		mockedFetchSeasons.mockResolvedValue(SEASONS);

		const { result } = renderHook(() => useSeasonSelection());

		await waitFor(() => expect(result.current.selectedSeason).toBe("2026/2027"));
		expect(result.current.seasons).toHaveLength(3);
	});

	it("lets the caller switch to a past season", async () => {
		mockedFetchSeasons.mockResolvedValue(SEASONS);

		const { result } = renderHook(() => useSeasonSelection());
		await waitFor(() => expect(result.current.selectedSeason).toBe("2026/2027"));

		act(() => result.current.setSelectedSeason("2024/2025"));

		expect(result.current.selectedSeason).toBe("2024/2025");
	});

	it("leaves the selection empty when the fetch fails", async () => {
		mockedFetchSeasons.mockRejectedValue(new Error("boom"));

		const { result } = renderHook(() => useSeasonSelection());

		await waitFor(() => expect(mockedFetchSeasons).toHaveBeenCalled());
		expect(result.current.selectedSeason).toBe("");
		expect(result.current.seasons).toEqual([]);
	});
});
