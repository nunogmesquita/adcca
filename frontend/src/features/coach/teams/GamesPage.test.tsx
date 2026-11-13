import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCalendar, TeamEvent } from "@/api/coachCalendar";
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
	wellnessEnabled: false,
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
				value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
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
		expect(await screen.findByText("Iniciados A vs Futuro")).toBeInTheDocument();
		const played = screen.getByRole("region", { name: "Jogados" });
		expect(
			within(played)
				.getAllByText(/^Iniciados A vs /)
				.map((e) => e.textContent),
		).toEqual(["Iniciados A vs Segundo", "Iniciados A vs Primeiro"]);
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

	it("adds a game with the competition the team already uses", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([game("a", "2026-10-03T09:00:00Z", "Primeiro", [1, 0])]),
		);
		api.createEvent.mockResolvedValue({});
		show();
		await screen.findByText("Iniciados A vs Primeiro");
		await userEvent.click(screen.getByRole("button", { name: "Novo jogo" }));
		expect(screen.getByDisplayValue("Distrital")).toBeInTheDocument();
		await userEvent.type(screen.getByRole("searchbox", { name: /Adversário/ }), "Novo");
		await userEvent.click(await screen.findByRole("button", { name: /Novo FC/ }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		await waitFor(() => expect(api.createEvent).toHaveBeenCalled());
		expect(api.createEvent.mock.calls[0]?.[1]).toMatchObject({
			type: "GAME",
			game: { opponentClubId: "novo", competition: "Distrital" },
		});
	});

	it("shows an error when the games can't be loaded", async () => {
		api.fetchSeasonSettings.mockImplementation(() => Promise.reject(new Error("Sem permissão")));
		show();
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
