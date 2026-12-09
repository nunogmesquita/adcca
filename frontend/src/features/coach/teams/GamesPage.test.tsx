import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCalendar, TeamEvent } from "@/api/coachCalendar";
import type { TeamCompetition } from "@/api/coachTeams";
import { GamesPage } from "./GamesPage";
import { TeamProvider } from "./TeamContext";

const api = vi.hoisted(() => ({
	fetchSeasonSettings: vi.fn(),
	fetchCalendar: vi.fn(),
	createEvent: vi.fn(),
	EVENT_TYPES: [
		"TRAINING",
		"GAME",
		"GAME_ANALYSIS",
		"MEETING_ATHLETES",
		"MEETING_PARENTS",
		"OTHER",
	],
}));
vi.mock("@/api/coachCalendar", () => api);
vi.mock("@/api/opponentClubs", () => ({
	fetchClubs: vi.fn().mockResolvedValue([
		{
			id: "novo",
			name: "Novo FC",
			initials: "NF",
			crestUrl: null,
			pavilionName: null,
			pavilionMapsUrl: null,
			games: 0,
			updatedByName: null,
			updatedAt: null,
		},
	]),
	createClub: vi.fn(),
}));

const entry = (over: Partial<TeamCompetition>): TeamCompetition => ({
	id: "x",
	name: "Campeonato Distrital",
	phase: null,
	kind: "LEAGUE",
	resultsUrl: null,
	position: null,
	games: 0,
	table: null,
	...over,
});
const competitions = [
	entry({
		id: "serie",
		phase: "1.ª Série",
		position: 2,
		games: 3,
		table: { played: 3, wins: 2, draws: 1, losses: 0, goalsFor: 7, goalsAgainst: 3 },
	}),
	entry({ id: "cup", name: "Taça AF Braga", kind: "CUP" }),
	entry({ id: "final", phase: "Fase de Campeão" }),
];
const reloadCompetitions = vi.fn().mockResolvedValue(undefined);

const game = (
	id: string,
	startsAt: string,
	opponent: string,
	goals?: [number, number],
): TeamEvent => ({
	id,
	type: "GAME",
	title: null,
	startsAt,
	endsAt: startsAt.replace("T09", "T10"),
	location: null,
	notes: null,
	version: 0,
	utNumber: null,
	game: {
		homeAway: "HOME",
		opponent,
		competition: "Distrital",
		competitionId: "final",
		official: true,
		serie: null,
		round: null,
		venue: null,
		halfMinutes: 25,
		recordPlayers: true,
		result: {
			goalsFor: goals?.[0] ?? null,
			goalsAgainst: goals?.[1] ?? null,
			extraTimeFor: null,
			extraTimeAgainst: null,
			penaltiesFor: null,
			penaltiesAgainst: null,
		},
		externalSource: null,
		externalId: null,
	},
});

const settings = {
	trainingStart: "2026-09-01",
	trainingEnd: "2027-07-31",
	defaultStart: "2026-09-01",
	defaultEnd: "2027-07-31",
	configured: true,
	generatedAt: null,
};

const calendar = (events: TeamEvent[]): TeamCalendar => ({
	settings,
	events,
	blackouts: [],
	notes: [],
});

function show() {
	render(
		<MemoryRouter>
			<TeamProvider
				value={{
					teamId: "t1",
					teamName: "Iniciados A",
					sport: "Futsal",
					level: "Iniciados",
					competitions,
					reloadCompetitions,
				}}
			>
				<GamesPage />
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date("2026-10-14T12:00:00Z"));
	for (const fn of Object.values(api))
		if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();
	api.fetchSeasonSettings.mockResolvedValue(settings);
});
afterEach(() => {
	vi.useRealTimers();
	cleanup();
});

describe("GamesPage", () => {
	it("lists the next games, then the played ones with their score, newest first", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([
				game("a", "2026-10-03T09:00:00Z", "Primeiro", [1, 0]),
				game("b", "2026-10-10T09:00:00Z", "Segundo", [2, 2]),
				game("c", "2026-10-24T09:00:00Z", "Futuro"),
			]),
		);
		show();
		expect(await screen.findByText("ADCCA vs Futuro")).toBeInTheDocument();
		const played = screen.getByRole("region", { name: "Jogados" });
		expect(
			within(played)
				.getAllByText(/^ADCCA vs /)
				.map((e) => e.textContent),
		).toEqual(["ADCCA vs Segundo", "ADCCA vs Primeiro"]);
		expect(within(played).getByText("2 – 2")).toBeInTheDocument();
		expect(
			within(screen.getByRole("region", { name: "Próximos" })).getByText("Sem resultado"),
		).toBeInTheDocument();
	});

	it("ignores events that are not games", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([{ ...game("t", "2026-10-20T17:00:00Z", "x"), type: "TRAINING", game: null }]),
		);
		show();
		expect(await screen.findByText("Ainda não há jogos. Adicione o primeiro.")).toBeInTheDocument();
	});

	it("adds a game on the competition of the team's latest game", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([game("a", "2026-10-03T09:00:00Z", "Primeiro", [1, 0])]),
		);
		api.createEvent.mockResolvedValue({});
		show();
		await screen.findByText("ADCCA vs Primeiro");
		await userEvent.click(screen.getByRole("button", { name: "Novo jogo" }));
		expect(screen.getByRole("combobox", { name: /^Competição/ })).toHaveValue("final");
		await userEvent.type(screen.getByRole("searchbox", { name: /Adversário/ }), "Novo");
		await userEvent.click(await screen.findByRole("button", { name: /Novo FC/ }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		await waitFor(() => expect(api.createEvent).toHaveBeenCalled());
		expect(api.createEvent.mock.calls[0]?.[1]).toMatchObject({
			type: "GAME",
			game: { opponentClubId: "novo", competitionId: "final" },
		});
		// The new game may move a table.
		await waitFor(() => expect(reloadCompetitions).toHaveBeenCalled());
	});

	it("lists the season's competitions, a league with its table", async () => {
		api.fetchCalendar.mockResolvedValue(calendar([]));
		show();
		const section = await screen.findByRole("region", { name: "Competições" });
		expect(within(section).getByText("Campeonato Distrital · 1.ª Série")).toBeInTheDocument();
		expect(within(section).getByText(/2º lugar · 3J 2V 1E 0D · GM 7 GS 3/)).toBeInTheDocument();
		expect(within(section).getByText(/Taça \/ Torneio · Jogos: 0/)).toBeInTheDocument();
	});

	it("shows an error when the games can't be loaded", async () => {
		api.fetchSeasonSettings.mockImplementation(() => Promise.reject(new Error("Sem permissão")));
		show();
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
