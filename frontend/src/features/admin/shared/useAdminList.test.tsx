import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActiveSeasonProvider } from "@/contexts/ActiveSeasonContext";
import { type AdminListConfig, useAdminList } from "./useAdminList";

vi.mock("@/api/seasons", () => ({
	fetchActiveSeasonName: vi.fn().mockResolvedValue(null),
}));

type Item = { id: string; name: string };

function config(overrides: Partial<AdminListConfig<Item, "name">>): AdminListConfig<Item, "name"> {
	return {
		fetchFn: vi.fn().mockResolvedValue([]),
		columns: [{ key: "name", label: "Nome" }],
		getSortValue: (item) => item.name,
		exportMapper: (item) => ({ name: item.name }),
		defaultSortField: "name",
		...overrides,
	};
}

const withActiveSeason = ({ children }: { children: ReactNode }) => (
	<ActiveSeasonProvider>{children}</ActiveSeasonProvider>
);

describe("useAdminList", () => {
	it("exports the table's columns unless the list offers more", async () => {
		const plainConfig = config({});
		const plain = renderHook(() => useAdminList(plainConfig));
		await waitFor(() => expect(plain.result.current.loading).toBe(false));
		expect(plain.result.current.exportColumns).toEqual([{ key: "name", label: "Nome" }]);

		const exportColumns = [
			{ key: "name", label: "Nome" },
			{ key: "iban", label: "IBAN" },
		];
		const moreConfig = config({ exportColumns });
		const more = renderHook(() => useAdminList(moreConfig));
		await waitFor(() => expect(more.result.current.loading).toBe(false));
		expect(more.result.current.exportColumns).toEqual(exportColumns);
	});

	it("exposes the fetch error instead of silently returning an empty list", async () => {
		const cfg = config({
			fetchFn: vi.fn().mockRejectedValue(new Error("Atividade não encontrada")),
		});

		const { result } = renderHook(() => useAdminList(cfg));

		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(result.current.error).toBe("Atividade não encontrada");
		expect(result.current.items).toEqual([]);
	});

	it("flags a seasonal list with no active season and does not fetch", async () => {
		const fetchFn = vi.fn().mockResolvedValue([]);
		const cfg = config({ fetchFn, useSeasons: true });

		const { result } = renderHook(() => useAdminList(cfg), { wrapper: withActiveSeason });

		await waitFor(() => expect(result.current.noActiveSeason).toBe(true));
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it("does not flag non-seasonal lists", async () => {
		const cfg = config({});

		const { result } = renderHook(() => useAdminList(cfg), { wrapper: withActiveSeason });

		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(result.current.noActiveSeason).toBe(false);
	});

	it("keeps the latest season's rows when an earlier request answers last", async () => {
		let answerFirst: (items: Item[]) => void = () => {};
		const fetchFn = vi
			.fn()
			.mockImplementationOnce(() => new Promise<Item[]>((resolve) => (answerFirst = resolve)))
			.mockResolvedValueOnce([{ id: "b", name: "2026/2027 row" }]);
		const cfg = config({ fetchFn, useSeasons: true });

		const { result } = renderHook(() => useAdminList(cfg), { wrapper: withActiveSeason });
		act(() => result.current.setSelectedSeason("2025/2026"));
		await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
		act(() => result.current.setSelectedSeason("2026/2027"));
		await waitFor(() => expect(result.current.items).toEqual([{ id: "b", name: "2026/2027 row" }]));

		await act(async () => answerFirst([{ id: "a", name: "2025/2026 row" }]));

		expect(result.current.items).toEqual([{ id: "b", name: "2026/2027 row" }]);
	});

	it("starts a filter at its default value and clears back to it", async () => {
		const cfg = config({
			fetchFn: vi.fn().mockResolvedValue([
				{ id: "a", name: "on" },
				{ id: "b", name: "off" },
			]),
			filters: [{ key: "state", label: "Estado", placeholder: "Todos", defaultValue: "on" }],
			matchesFilter: (item, _key, value) => item.name === value,
		});

		const { result } = renderHook(() => useAdminList(cfg));
		await waitFor(() => expect(result.current.loading).toBe(false));

		expect(result.current.filtered.map((i) => i.id)).toEqual(["a"]);
		expect(result.current.hasActiveFilters).toBe(false);

		act(() => result.current.setFilterValue("state", ""));
		expect(result.current.filtered).toHaveLength(2);
		expect(result.current.hasActiveFilters).toBe(true);

		act(() => result.current.clearFilters());
		expect(result.current.filterValues.state).toBe("on");
	});

	describe("coming back to the list", () => {
		const filterConfig = () =>
			config({
				columns: [
					{ key: "name", label: "Nome" },
					{ key: "email", label: "Email" },
				] as AdminListConfig<Item, "name">["columns"],
				filters: [{ key: "state", label: "Estado", placeholder: "Todos" }],
				matchesFilter: () => true,
				matchesSearch: () => true,
			});

		afterEach(() => window.history.replaceState(null, "", "/"));

		it("finds the search, filters and sort it was left with", async () => {
			window.history.replaceState(null, "", "/admin/atletas");
			const first = renderHook(() => useAdminList(filterConfig()));
			await waitFor(() => expect(first.result.current.loading).toBe(false));
			act(() => {
				first.result.current.setSearch("ana");
				first.result.current.setFilterValue("state", "on");
				first.result.current.handleSort("email" as "name");
			});
			act(() => first.result.current.handleSort("email" as "name"));
			first.unmount();

			const back = renderHook(() => useAdminList(filterConfig()));
			await waitFor(() => expect(back.result.current.loading).toBe(false));
			expect(back.result.current.search).toBe("ana");
			expect(back.result.current.filterValues.state).toBe("on");
			expect(back.result.current.sortField).toBe("email");
			expect(back.result.current.sortDir).toBe("desc");
		});

		it("keeps each list apart, and forgets what Limpar filtros cleared", async () => {
			window.history.replaceState(null, "", "/admin/atletas");
			const athletes = renderHook(() => useAdminList(filterConfig()));
			await waitFor(() => expect(athletes.result.current.loading).toBe(false));
			act(() => athletes.result.current.setFilterValue("state", "on"));
			athletes.unmount();

			window.history.replaceState(null, "", "/admin/encarregados-educacao");
			const parents = renderHook(() => useAdminList(filterConfig()));
			await waitFor(() => expect(parents.result.current.loading).toBe(false));
			expect(parents.result.current.filterValues.state).toBe("");
			parents.unmount();

			window.history.replaceState(null, "", "/admin/atletas");
			const again = renderHook(() => useAdminList(filterConfig()));
			await waitFor(() => expect(again.result.current.loading).toBe(false));
			act(() => again.result.current.clearFilters());
			again.unmount();

			const cleared = renderHook(() => useAdminList(filterConfig()));
			await waitFor(() => expect(cleared.result.current.loading).toBe(false));
			expect(cleared.result.current.hasActiveFilters).toBe(false);
		});

		it("ignores a remembered sort on a column the list no longer has", async () => {
			window.history.replaceState(null, "", "/admin/atletas");
			sessionStorage.setItem(
				"adcca.list./admin/atletas",
				JSON.stringify({ search: "", filterValues: {}, sortField: "gone", sortDir: "desc" }),
			);
			const { result } = renderHook(() => useAdminList(filterConfig()));
			await waitFor(() => expect(result.current.loading).toBe(false));
			expect(result.current.sortField).toBe("name");
			expect(result.current.sortDir).toBe("asc");
		});
	});
});
