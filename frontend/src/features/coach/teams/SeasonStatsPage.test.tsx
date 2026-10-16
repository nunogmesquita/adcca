import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ev } from "../live/liveFixtures";
import { SeasonStatsPage } from "./SeasonStatsPage";
import { TeamProvider } from "./TeamContext";

const extras = vi.hoisted(() => ({ fetchSeasonLogs: vi.fn() }));
const teams = vi.hoisted(() => ({ fetchSquad: vi.fn() }));
vi.mock("@/api/coachGameExtras", () => extras);
vi.mock("@/api/coachTeams", () => teams);

const goal = (team: "US" | "THEM", athleteId: string | null = null) =>
	ev({ type: "GOAL", team, outcome: "JOGADA", athleteId, second: 60 });

function show() {
	render(
		<TeamProvider
			value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
		>
			<SeasonStatsPage />
		</TeamProvider>,
	);
}

beforeEach(() => {
	extras.fetchSeasonLogs.mockReset();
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
});
