import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRememberedSeasonSelection } from "@/hooks/useRememberedSeasonSelection";

vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([
		{ id: "1", name: "2025/2026", active: false },
		{ id: "2", name: "2026/2027", active: true },
	]),
}));

afterEach(() => sessionStorage.clear());

function setup(url: string) {
	const wrapper = ({ children }: { children: ReactNode }) => (
		<MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
	);
	return renderHook(
		() => ({ selection: useRememberedSeasonSelection("atletas"), location: useLocation() }),
		{ wrapper },
	);
}

describe("useRememberedSeasonSelection", () => {
	it("starts on the active season", async () => {
		const { result } = setup("/admin/atletas");
		await waitFor(() => expect(result.current.selection.selectedSeason).toBe("2026/2027"));
	});

	it("starts on the season in the address", async () => {
		const { result } = setup("/admin/atletas?epoca=2025%2F2026");
		await waitFor(() => expect(result.current.selection.selectedSeason).toBe("2025/2026"));
	});

	it("puts a chosen season in the address and remembers it for a later visit without one", async () => {
		const first = setup("/admin/atletas?filtro=x");
		await waitFor(() => expect(first.result.current.selection.selectedSeason).toBe("2026/2027"));
		act(() => first.result.current.selection.setSelectedSeason("2025/2026"));
		expect(first.result.current.location.search).toBe("?filtro=x&epoca=2025%2F2026");
		first.unmount();

		const back = setup("/admin/atletas");
		await waitFor(() => expect(back.result.current.selection.selectedSeason).toBe("2025/2026"));
	});

	it("falls back to the active season when the remembered one is gone", async () => {
		sessionStorage.setItem("adcca.season.atletas", "2019/2020");
		const { result } = setup("/admin/atletas");
		await waitFor(() => expect(result.current.selection.selectedSeason).toBe("2026/2027"));
	});
});
