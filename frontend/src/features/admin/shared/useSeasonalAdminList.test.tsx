import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchSeasons } from "@/api/seasons";
import { t } from "@/i18n";
import type { AdminListConfig } from "./useAdminList";
import { useSeasonalAdminList } from "./useSeasonalAdminList";

vi.mock("@/api/seasons", () => ({
	fetchActiveSeasonName: vi.fn().mockResolvedValue("2026/2027"),
	fetchSeasons: vi.fn(),
}));

type Item = { id: string; name: string };
const fetchFn = vi.fn();
const config: AdminListConfig<Item, "name"> = {
	fetchFn,
	useSeasons: true,
	columns: [{ key: "name", label: "Nome" }],
	getSortValue: (item) => item.name,
	exportMapper: (item) => ({ name: item.name }),
	defaultSortField: "name",
};

const at = (url: string) => ({
	wrapper: ({ children }: { children: ReactNode }) => (
		<MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
	),
});
const useItems = () => useSeasonalAdminList<Item, "name">(config, "itens");

beforeEach(() => {
	fetchFn.mockReset().mockResolvedValue([{ id: "1", name: "Ana" }]);
	vi.mocked(fetchSeasons)
		.mockReset()
		.mockResolvedValue([
			{ id: "s1", name: "2025/2026", active: false },
			{ id: "s2", name: "2026/2027", active: true },
		]);
});

afterEach(() => sessionStorage.clear());

describe("useSeasonalAdminList", () => {
	it("fetches the active season's items, then the season picked", async () => {
		const { result } = renderHook(useItems, at("/itens"));
		await waitFor(() => expect(result.current.items).toHaveLength(1));
		expect(fetchFn).toHaveBeenCalledExactlyOnceWith("2026/2027");

		act(() => result.current.season.setSelectedSeason("2025/2026"));

		await waitFor(() => expect(fetchFn).toHaveBeenLastCalledWith("2025/2026"));
		expect(result.current.selectedSeason).toBe("2025/2026");
	});

	it("starts at the season in the address", async () => {
		renderHook(useItems, at("/itens?epoca=2025/2026"));

		await waitFor(() => expect(fetchFn).toHaveBeenCalledExactlyOnceWith("2025/2026"));
	});

	it("fails when the seasons can't be loaded, instead of waiting for one", async () => {
		vi.mocked(fetchSeasons).mockRejectedValue(new Error("offline"));
		const { result } = renderHook(useItems, at("/itens"));

		await waitFor(() => expect(result.current.error).toBe(t("common.loadError")));
		expect(result.current.loading).toBe(false);
		expect(fetchFn).not.toHaveBeenCalled();
	});
});
