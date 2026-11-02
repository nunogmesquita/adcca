import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClubViewPage } from "./ClubViewPage";

const api = vi.hoisted(() => ({ fetchClubView: vi.fn(), fetchSeasons: vi.fn() }));
vi.mock("@/api/clubView", () => ({ fetchClubView: api.fetchClubView }));
vi.mock("@/api/seasons", () => ({ fetchSeasons: api.fetchSeasons }));

const view = {
	season: "2026/2027",
	bands: [
		{
			ageBand: "U7",
			level: "Petizes",
			athletes: 3,
			minutesShare: null,
			preventionPercent: null,
			injuriesPer1000h: null,
		},
		{
			ageBand: "U15",
			level: "Iniciados",
			athletes: 29,
			minutesShare: [25, 27, 25, 23],
			preventionPercent: 71,
			injuriesPer1000h: 6.2,
		},
	],
};

beforeEach(() => {
	api.fetchClubView.mockReset();
	api.fetchSeasons.mockReset();
	api.fetchClubView.mockResolvedValue(view);
	api.fetchSeasons.mockResolvedValue([]);
});
afterEach(cleanup);

describe("ClubViewPage", () => {
	it("shows each escalão's aggregates", async () => {
		render(<ClubViewPage />);
		const row = (await screen.findByRole("rowheader", { name: "Iniciados" })).closest("tr");
		const cells = within(row as HTMLElement);
		expect(cells.getByText("T1 25%, T2 27%, T3 25%, T4 23%")).toBeInTheDocument();
		expect(cells.getByText("71%")).toBeInTheDocument();
		expect(cells.getByText("6,2")).toBeInTheDocument();
		expect(cells.getByText("29")).toBeInTheDocument();
	});

	it("says when there is too little to show", async () => {
		render(<ClubViewPage />);
		const row = (await screen.findByRole("rowheader", { name: "Petizes" })).closest("tr");
		expect(within(row as HTMLElement).getAllByText("Poucos dados")).toHaveLength(3);
	});

	it("moves to another season", async () => {
		api.fetchSeasons.mockResolvedValue([{ name: "2026/2027" }, { name: "2025/2026" }]);
		render(<ClubViewPage />);
		fireEvent.change(await screen.findByRole("combobox"), { target: { value: "2025/2026" } });
		await waitFor(() => expect(api.fetchClubView).toHaveBeenCalledWith("2025/2026"));
	});

	it("says when the season has no teams", async () => {
		api.fetchClubView.mockResolvedValue({ season: "2026/2027", bands: [] });
		render(<ClubViewPage />);
		expect(await screen.findByText(/ainda não tem equipas/)).toBeInTheDocument();
	});

	it("says why it could not load", async () => {
		api.fetchClubView.mockRejectedValue(new Error("Sem acesso"));
		render(<ClubViewPage />);
		expect(await screen.findByText("Sem acesso")).toBeInTheDocument();
	});
});
