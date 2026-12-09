import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamCompetition } from "@/api/coachTeams";

const api = vi.hoisted(() => ({
	createCompetition: vi.fn(),
	updateCompetition: vi.fn(),
	deleteCompetition: vi.fn(),
}));
vi.mock("@/api/coachTeams", () => api);

import { CompetitionsSection } from "./CompetitionsSection";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const league: TeamCompetition = {
	id: "serie",
	name: "Distrital",
	phase: "1.ª Série",
	kind: "LEAGUE",
	resultsUrl: "https://fpf.pt/x",
	position: 1,
	games: 4,
	table: { played: 4, wins: 3, draws: 0, losses: 1, goalsFor: 12, goalsAgainst: 5 },
};

function show(competitions: TeamCompetition[] = [league]) {
	const onChange = vi.fn().mockResolvedValue(undefined);
	render(<CompetitionsSection teamId="t1" competitions={competitions} onChange={onChange} />);
	return onChange;
}

describe("CompetitionsSection", () => {
	it("shows each entry with its table and results link", () => {
		show();
		expect(screen.getByText("Distrital · 1.ª Série")).toBeInTheDocument();
		expect(screen.getByText("1º lugar · 4J 3V 0E 1D · GM 12 GS 5")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Resultados oficiais" })).toHaveAttribute(
			"href",
			"https://fpf.pt/x",
		);
	});

	it("says what to add when the team has none", () => {
		show([]);
		expect(screen.getByText(/Ainda não há competições/)).toBeInTheDocument();
	});

	it("adds an entry and reloads", async () => {
		api.createCompetition.mockResolvedValue({});
		const onChange = show([]);
		await userEvent.click(screen.getByRole("button", { name: "Adicionar competição" }));
		await userEvent.type(screen.getByRole("textbox", { name: /Nome da competição/ }), "Taça");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(onChange).toHaveBeenCalled());
		expect(api.createCompetition).toHaveBeenCalledWith(
			"t1",
			expect.objectContaining({ name: "Taça" }),
		);
	});

	it("warns how many games an entry has before removing it", async () => {
		api.deleteCompetition.mockResolvedValue(undefined);
		const onChange = show();
		await userEvent.click(screen.getByRole("button", { name: "Distrital · 1.ª Série" }));
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));

		expect(screen.getByText(/4 jogo\(s\) pertencem a esta competição/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));
		await waitFor(() => expect(api.deleteCompetition).toHaveBeenCalledWith("t1", "serie"));
		expect(onChange).toHaveBeenCalled();
	});
});
