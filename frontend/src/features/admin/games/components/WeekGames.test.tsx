import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AdminGame } from "@/api/adminGames";
import { addDays, startOfWeek } from "@/features/coach/calendar/calendarDates";
import { todayIso } from "@/utils/dateUtils";
import { WeekGames } from "./WeekGames";

const api = vi.hoisted(() => ({
	fetchGamesBetween: vi.fn(),
	updateGame: vi.fn(),
	deleteGame: vi.fn(),
	fetchGameAtStake: vi.fn(),
}));
vi.mock("@/api/adminGames", () => api);
vi.mock("@/api/opponentClubs", () => ({
	fetchClubs: vi.fn().mockResolvedValue([]),
	createClub: vi.fn(),
}));

const away: AdminGame = {
	teamId: "t1",
	teamName: "Iniciados",
	sport: "Futsal",
	level: "Iniciados",
	event: {
		id: "g1",
		type: "GAME",
		title: null,
		startsAt: "2026-11-08T11:00:00Z",
		endsAt: "2026-11-08T12:30:00Z",
		location: null,
		notes: null,
		version: 3,
		utNumber: null,
		timeTbd: false,
		game: {
			homeAway: "AWAY",
			opponent: "SC Maximinos",
			opponentClubId: "max",
			opponentInitials: "SM",
			opponentCrestUrl: null,
			status: "SCHEDULED",
			competition: null,
			official: true,
			serie: null,
			round: null,
			venue: "Pavilhão de Maximinos",
			venueMapsUrl: null,
			mapsLink: null,
			halfMinutes: 25,
			recordPlayers: true,
			result: {
				goalsFor: null,
				goalsAgainst: null,
				extraTimeFor: null,
				extraTimeAgainst: null,
				penaltiesFor: null,
				penaltiesAgainst: null,
			},
			externalSource: null,
			externalId: null,
		},
	},
};

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("WeekGames", () => {
	it("types an away score in the order the game is written, and sends it from our side", async () => {
		api.fetchGamesBetween.mockResolvedValue([away]);
		api.updateGame.mockResolvedValue(away);
		render(<WeekGames season="2026/2027" />);
		expect(await screen.findByText("Falta resultado")).toBeInTheDocument();
		await userEvent.type(screen.getByLabelText("Resultado SC Maximinos"), "5");
		await userEvent.type(screen.getByLabelText("Resultado ADCCA"), "1");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		await waitFor(() => expect(api.updateGame).toHaveBeenCalled());
		const [teamId, eventId, input] = api.updateGame.mock.calls[0] ?? [];
		expect([teamId, eventId, input.version]).toEqual(["t1", "g1", 3]);
		expect(input.game).toMatchObject({
			opponentClubId: "max",
			result: { goalsFor: 1, goalsAgainst: 5 },
		});
	});

	it("opens a past season on its last week and stops at its ends, with no current-week button", async () => {
		api.fetchGamesBetween.mockResolvedValue([]);
		render(<WeekGames season="2020/2021" />);
		expect(await screen.findByText("26/07 a 01/08")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Semana seguinte" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Semana anterior" })).toBeEnabled();
		expect(screen.queryByRole("button", { name: "Semana atual" })).not.toBeInTheDocument();
	});

	it("jumps back to the week holding today", async () => {
		api.fetchGamesBetween.mockResolvedValue([]);
		const today = todayIso();
		const year = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 8 ? 1 : 0);
		render(<WeekGames season={`${year}/${year + 1}`} />);
		const current = await screen.findByRole("button", { name: "Semana atual" });
		const monday = startOfWeek(today);
		const shortDay = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
		const label = `${shortDay(monday)} a ${shortDay(addDays(monday, 6))}`;
		const prev = screen.getByRole("button", { name: "Semana anterior" });
		if (prev.hasAttribute("disabled")) {
			await userEvent.click(screen.getByRole("button", { name: "Semana seguinte" }));
		} else {
			await userEvent.click(prev);
		}
		expect(current).toBeEnabled();
		await userEvent.click(current);
		expect(screen.getByText(label)).toBeInTheDocument();
		expect(current).toBeDisabled();
	});
});
