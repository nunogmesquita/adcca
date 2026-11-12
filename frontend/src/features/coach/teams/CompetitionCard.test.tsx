import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCompetition } from "@/api/coachTeams";
import { CompetitionCard } from "./CompetitionCard";
import { TeamProvider } from "./TeamContext";

const api = vi.hoisted(() => ({
	updateCompetition: vi.fn(),
	deleteCompetition: vi.fn(),
}));

vi.mock("@/api/coachTeams", () => api);

const standings: TeamCompetition = {
	id: "c1",
	teamId: "t1",
	season: "2026/2027",
	competitionName: "Liga Distrital",
	serie: 1,
	resultsUrl: "https://resultados.fpf.pt/liga",
	position: 2,
	points: 12,
	gamesPlayed: 6,
	wins: 4,
	draws: 0,
	losses: 2,
	goalsFor: 20,
	goalsAgainst: 10,
	nextOpponents: ["Aves"],
	createdAt: null,
	updatedAt: null,
};

/** Holds the team's competition the way the team page does, for the card to read and change. */
function Team({ initial }: Readonly<{ initial: TeamCompetition | null | undefined }>) {
	const [competition, setCompetition] = useState(initial);
	return (
		<MemoryRouter>
			<TeamProvider
				value={{
					teamId: "t1",
					teamName: "Iniciados A",
					sport: "Futsal",
					level: "Iniciados",
					competition,
					onCompetitionChange: setCompetition,
				}}
			>
				<CompetitionCard />
			</TeamProvider>
		</MemoryRouter>
	);
}

const show = (initial: TeamCompetition | null | undefined) => render(<Team initial={initial} />);

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
});

afterEach(() => {
	cleanup();
});

describe("CompetitionCard", () => {
	it("sends the coach to the macrociclo when the team has no competition", () => {
		show(null);

		expect(screen.getByText(/Defina a competição da equipa no Macrociclo/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ir para o Macrociclo" })).toHaveAttribute(
			"href",
			"/treinador/equipas/t1/planos/macrociclo",
		);
		expect(screen.queryByRole("button", { name: /Adicionar competição/ })).toBeNull();
	});

	it("waits while the competition is still loading", () => {
		show(undefined);

		expect(screen.queryByText(/Defina a competição/)).toBeNull();
	});

	it("shows the standings and the federation's results link", () => {
		show(standings);

		expect(screen.getByText(/Liga Distrital · Série 1/)).toBeInTheDocument();
		expect(screen.getByText(/2º lugar · 12 pontos/)).toBeInTheDocument();
		expect(screen.getByText(/Próx: Aves/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Resultados no site da FPF" })).toHaveAttribute(
			"href",
			"https://resultados.fpf.pt/liga",
		);
	});

	it("saves the standings, keeping the competition's name and link", async () => {
		api.updateCompetition.mockResolvedValue({ ...standings, points: 15 });
		show(standings);

		await userEvent.click(screen.getByRole("button", { name: "Editar" }));
		await userEvent.clear(screen.getByLabelText("Pontos"));
		await userEvent.type(screen.getByLabelText("Pontos"), "15");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(api.updateCompetition).toHaveBeenCalledWith(
			"t1",
			expect.objectContaining({
				competitionName: "Liga Distrital",
				resultsUrl: "https://resultados.fpf.pt/liga",
				points: 15,
			}),
		);
		expect(await screen.findByText(/15 pontos/)).toBeInTheDocument();
	});

	it("keeps the form open and says why when saving fails", async () => {
		api.updateCompetition.mockRejectedValue(new Error("Não pode ser negativo"));
		show(standings);

		await userEvent.click(screen.getByRole("button", { name: "Editar" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Não pode ser negativo");
		expect(screen.getByLabelText("Pontos")).toBeInTheDocument();
	});

	it("asks before deleting, then removes the competition", async () => {
		api.deleteCompetition.mockResolvedValue(undefined);
		show(standings);

		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		expect(api.deleteCompetition).not.toHaveBeenCalled();
		expect(
			screen.getByText("Tem a certeza que deseja eliminar os dados da competição?"),
		).toBeInTheDocument();

		await userEvent.click(
			screen.getAllByRole("button", { name: "Eliminar" }).at(-1) as HTMLElement,
		);

		expect(api.deleteCompetition).toHaveBeenCalledWith("t1");
		expect(await screen.findByText(/Defina a competição da equipa/)).toBeInTheDocument();
	});

	it("shows a failed delete and keeps the competition", async () => {
		api.deleteCompetition.mockRejectedValue(new Error("Sem permissão"));
		show(standings);

		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		await userEvent.click(
			screen.getAllByRole("button", { name: "Eliminar" }).at(-1) as HTMLElement,
		);

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem permissão");
		expect(screen.getByText(/Liga Distrital/)).toBeInTheDocument();
	});
});
