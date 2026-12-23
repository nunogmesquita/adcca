import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ev } from "../live/liveFixtures";
import { SeasonStatsPage } from "./SeasonStatsPage";
import { TeamProvider } from "./TeamContext";
import { featuresOfSport } from "./teamFeatures";

const extras = vi.hoisted(() => ({ fetchSeasonLogs: vi.fn(), fetchSeasonResults: vi.fn() }));
const teams = vi.hoisted(() => ({
	fetchSquad: vi.fn(),
	fetchCompetitions: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/api/coachGameExtras", () => extras);
vi.mock("@/api/coachTeams", () => teams);
vi.mock("../live/components/TrainedPlayedView", () => ({
	TrainedPlayedView: () => <p>Onde sofremos golos?</p>,
}));

const goal = (team: "US" | "THEM", athleteId: string | null = null) =>
	ev({ type: "GOAL", team, outcome: "JOGADA", athleteId, second: 60 });

function show(sport = "Futsal", tagging = false) {
	render(
		<TeamProvider
			value={{
				teamId: "t1",
				teamName: "Iniciados A",
				sport,
				level: "Iniciados",
				features: { ...featuresOfSport(sport), tagging },
			}}
		>
			<SeasonStatsPage />
		</TeamProvider>,
	);
}

beforeEach(() => {
	extras.fetchSeasonLogs.mockReset();
	extras.fetchSeasonResults.mockReset();
	teams.fetchSquad.mockReset();
	teams.fetchSquad.mockResolvedValue([{ athleteId: "a", name: "Ana Reis", jerseyNumber: 7 }]);
});
afterEach(cleanup);

describe("SeasonStatsPage", () => {
	it("adds up the recorded games and names the players from the squad", async () => {
		extras.fetchSeasonLogs.mockResolvedValue([
			{
				eventId: "g1",
				startsAt: "2026-10-03T09:00:00Z",
				opponent: "A",
				halfMinutes: 25,
				events: [
					ev({ type: "STARTER", athleteId: "a" }),
					goal("US", "a"),
					goal("US", "a"),
					goal("THEM"),
					ev({ type: "END_HALF", half: 1, second: 1500 }),
					ev({ type: "END_HALF", half: 2, second: 1500 }),
				],
			},
		]);
		show();
		expect(await screen.findByText("Estatísticas da época")).toBeInTheDocument();
		expect(screen.getByText("1-0-0")).toBeInTheDocument();
		expect(await screen.findByRole("rowheader", { name: "7 Ana Reis" })).toBeInTheDocument();
	});

	it("shows the season and the analysis of goals conceded on one page, with no view to pick", async () => {
		extras.fetchSeasonLogs.mockResolvedValue([
			{
				eventId: "g1",
				startsAt: "2026-10-03T09:00:00Z",
				opponent: "A",
				halfMinutes: 25,
				events: [goal("THEM")],
			},
		]);
		show("Futsal", true);
		expect(await screen.findByText("0-0-1")).toBeInTheDocument();
		expect(screen.getByText("Onde sofremos golos?")).toBeInTheDocument();
		expect(screen.queryByRole("radio", { name: "Análise" })).toBeNull();
	});

	it("says what to expect before any game was recorded", async () => {
		extras.fetchSeasonLogs.mockResolvedValue([]);
		show();
		expect(await screen.findByText(/Ainda não há jogos registados ao vivo/)).toBeInTheDocument();
	});

	it("shows an error when the season can't be loaded", async () => {
		extras.fetchSeasonLogs.mockRejectedValue(new Error("Sem permissão"));
		show();
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	it("tells a volleyball season from its typed results, sets and points", async () => {
		const result = (sets: [number, number][]) => {
			const won = sets.filter(([f, a]) => f > a).length;
			return {
				goalsFor: won,
				goalsAgainst: sets.length - won,
				extraTimeFor: null,
				extraTimeAgainst: null,
				penaltiesFor: null,
				penaltiesAgainst: null,
				sets: sets.map(([pointsFor, pointsAgainst]) => ({ pointsFor, pointsAgainst })),
			};
		};
		extras.fetchSeasonResults.mockResolvedValue([
			{
				eventId: "g1",
				startsAt: "2026-10-03T09:00:00Z",
				opponent: "A",
				homeAway: "HOME",
				official: true,
				result: result([
					[25, 20],
					[25, 18],
					[20, 25],
					[25, 10],
				]),
				calledUp: ["a"],
				played: ["a"],
			},
			{
				eventId: "g2",
				startsAt: "2026-10-10T09:00:00Z",
				opponent: "B",
				homeAway: "AWAY",
				official: true,
				result: result([
					[20, 25],
					[22, 25],
				]),
				calledUp: ["a"],
				played: [],
			},
		]);
		show("Voleibol");
		expect(await screen.findByText("1-1")).toBeInTheDocument();
		expect(screen.getByText("3-3")).toBeInTheDocument();
		expect(screen.getByText("137-123")).toBeInTheDocument();
		expect(screen.getByRole("rowheader", { name: "7 Ana Reis" })).toBeInTheDocument();
		expect(extras.fetchSeasonLogs).not.toHaveBeenCalled();
	});
});
