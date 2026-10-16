import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCompetition } from "@/api/coachTeams";
import { CompetitionCard } from "./CompetitionCard";
import { TeamProvider } from "./TeamContext";

const api = vi.hoisted(() => ({
	fetchCompetition: vi.fn(),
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

function show() {
	render(
		<TeamProvider
			value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
		>
			<CompetitionCard />
		</TeamProvider>,
	);
}

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
});

afterEach(() => {
	cleanup();
});

describe("CompetitionCard", () => {
	it("offers to add a competition when there is none", async () => {
		api.fetchCompetition.mockResolvedValue(null);

		show();

		expect(await screen.findByRole("button", { name: /Adicionar competição/ })).toBeInTheDocument();
	});

	it("shows the standings", async () => {
		api.fetchCompetition.mockResolvedValue(standings);

		show();

		expect(await screen.findByText(/Liga Distrital · Série 1/)).toBeInTheDocument();
		expect(screen.getByText(/2º lugar · 12 pontos/)).toBeInTheDocument();
		expect(screen.getByText(/Próx: Aves/)).toBeInTheDocument();
	});

	it("shows a load failure with a way to try again, instead of looking empty", async () => {
		api.fetchCompetition
			.mockRejectedValueOnce(new Error("Sem ligação"))
			.mockResolvedValueOnce(standings);

		show();

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem ligação");
		expect(screen.queryByRole("button", { name: /Adicionar competição/ })).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByText(/Liga Distrital/)).toBeInTheDocument();
	});

	it("saves a new competition and shows it", async () => {
		api.fetchCompetition.mockResolvedValue(null);
		api.updateCompetition.mockResolvedValue(standings);
		show();

		await userEvent.click(await screen.findByRole("button", { name: /Adicionar competição/ }));
		await userEvent.type(screen.getByLabelText(/Nome da competição/), "Liga Distrital");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(api.updateCompetition).toHaveBeenCalledWith(
			"t1",
			expect.objectContaining({ competitionName: "Liga Distrital" }),
		);
		expect(await screen.findByText(/Liga Distrital · Série 1/)).toBeInTheDocument();
	});

	it("keeps the form open and says why when saving fails", async () => {
		api.fetchCompetition.mockResolvedValue(null);
		api.updateCompetition.mockRejectedValue(new Error("Não pode ser negativo"));
		show();

		await userEvent.click(await screen.findByRole("button", { name: /Adicionar competição/ }));
		await userEvent.type(screen.getByLabelText(/Nome da competição/), "Liga");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Não pode ser negativo");
		expect(screen.getByLabelText(/Nome da competição/)).toHaveValue("Liga");
	});

	it("asks before deleting, then removes the competition", async () => {
		api.fetchCompetition.mockResolvedValue(standings);
		api.deleteCompetition.mockResolvedValue(undefined);
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Eliminar" }));
		expect(api.deleteCompetition).not.toHaveBeenCalled();
		expect(
			screen.getByText("Tem a certeza que deseja eliminar os dados da competição?"),
		).toBeInTheDocument();

		await userEvent.click(
			screen.getAllByRole("button", { name: "Eliminar" }).at(-1) as HTMLElement,
		);

		expect(api.deleteCompetition).toHaveBeenCalledWith("t1");
		expect(await screen.findByRole("button", { name: /Adicionar competição/ })).toBeInTheDocument();
	});

	it("shows a failed delete and keeps the competition", async () => {
		api.fetchCompetition.mockResolvedValue(standings);
		api.deleteCompetition.mockRejectedValue(new Error("Sem permissão"));
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Eliminar" }));
		await userEvent.click(
			screen.getAllByRole("button", { name: "Eliminar" }).at(-1) as HTMLElement,
		);

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem permissão");
		expect(screen.getByText(/Liga Distrital/)).toBeInTheDocument();
	});
});
