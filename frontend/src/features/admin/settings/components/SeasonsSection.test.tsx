import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeasonsSection } from "./SeasonsSection";

const api = vi.hoisted(() => ({
	fetchSeasons: vi.fn(),
	createSeason: vi.fn(),
	activateSeason: vi.fn(),
	deleteSeason: vi.fn(),
	fetchAdminActivities: vi.fn(),
}));
vi.mock("@/api/activities", () => api);
vi.mock("@/api/seasons", () => api);
vi.mock("@/contexts/ActiveSeasonContext", () => ({
	useActiveSeasonStatus: () => ({ refresh: vi.fn() }),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const seasons = [
	{ id: "1", name: "2025/2026", active: false },
	{ id: "2", name: "2026/2027", active: true },
];

describe("SeasonsSection", () => {
	it("creates only the season after the latest, copying from the latest by default", async () => {
		api.fetchSeasons.mockResolvedValue(seasons);
		api.fetchAdminActivities.mockResolvedValue([{ id: "a1", sport: "Futsal", level: "Petizes" }]);
		api.createSeason.mockResolvedValue({ id: "3", name: "2027/2028", active: false });
		render(<SeasonsSection />);

		const create = await screen.findByRole("button", { name: "Criar época 2027/2028" });
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
		expect(screen.getByLabelText("Copiar atividades de (opcional)")).toHaveValue("2026/2027");
		expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
			"Não copiar",
			"2026/2027",
		]);
		await waitFor(() => expect(api.fetchAdminActivities).toHaveBeenCalledWith("2026/2027"));

		await userEvent.click(await screen.findByRole("checkbox"));
		await userEvent.click(create);
		await userEvent.click(
			within(screen.getByRole("dialog")).getByRole("button", { name: "Criar época" }),
		);

		await waitFor(() =>
			expect(api.createSeason).toHaveBeenCalledWith({
				name: "2027/2028",
				copyFromSeason: "2026/2027",
				activityIdsToCopy: ["a1"],
			}),
		);
	});

	it("deletes a season with its activities after saying how many go", async () => {
		api.fetchSeasons.mockResolvedValue(seasons);
		api.fetchAdminActivities.mockResolvedValue([
			{ id: "a1", sport: "Futsal", level: "Petizes" },
			{ id: "a2", sport: "Voleibol", level: "Minis" },
		]);
		api.deleteSeason.mockResolvedValue(undefined);
		render(<SeasonsSection />);

		await userEvent.click(await screen.findByRole("button", { name: "Eliminar" }));
		const dialog = await screen.findByRole("dialog");
		expect(
			await within(dialog).findByText(/Eliminar "2025\/2026" e as suas 2 atividades/),
		).toBeInTheDocument();
		await userEvent.click(within(dialog).getByRole("button", { name: "Eliminar" }));

		await waitFor(() => expect(api.deleteSeason).toHaveBeenCalledWith("1"));
	});
});
