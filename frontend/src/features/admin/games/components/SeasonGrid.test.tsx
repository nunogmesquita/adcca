import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeasonGrid } from "./SeasonGrid";

const games = vi.hoisted(() => ({ createGames: vi.fn() }));
const clubsApi = vi.hoisted(() => ({ createClub: vi.fn() }));
vi.mock("@/api/adminGames", () => games);
vi.mock("@/api/opponentClubs", () => clubsApi);

const team = { id: "t1", name: "Infantis A", sport: "Futsal", level: "Infantis", coaches: [] };
const vilar = {
	id: "vilar",
	name: "CR Vilar",
	initials: "CV",
	crestUrl: null,
	pavilionName: null,
	pavilionMapsUrl: null,
	games: 0,
	updatedByName: null,
	updatedAt: null,
};

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("SeasonGrid", () => {
	it("saves several jornadas at once, creating the clubs typed for the first time", async () => {
		clubsApi.createClub.mockResolvedValue({ ...vilar, id: "novo", name: "Fonte Nova AC" });
		games.createGames.mockResolvedValue([]);
		const onSaved = vi.fn();
		render(
			<SeasonGrid
				team={team}
				season="2026/2027"
				clubs={[vilar]}
				takenDays={[]}
				onSaved={onSaved}
			/>,
		);

		await userEvent.type(screen.getByLabelText("Data 1"), "2026-10-10");
		await userEvent.type(screen.getByLabelText("Hora 1"), "10:00");
		await userEvent.type(screen.getByLabelText("Adversário 1"), "cr vilar");
		await userEvent.click(screen.getByRole("button", { name: "Adicionar jornada" }));
		// The next jornada starts a week later, away.
		expect(screen.getByLabelText("Data 2")).toHaveValue("2026-10-17");
		await userEvent.clear(screen.getByLabelText("Hora 2"));
		await userEvent.type(screen.getByLabelText("Adversário 2"), "Fonte Nova AC");
		await userEvent.click(screen.getByRole("button", { name: "Guardar 2 jogos" }));

		await waitFor(() => expect(games.createGames).toHaveBeenCalled());
		expect(clubsApi.createClub).toHaveBeenCalledWith({
			name: "Fonte Nova AC",
			pavilionName: null,
			pavilionMapsUrl: null,
		});
		const [teamId, sent] = games.createGames.mock.calls[0] ?? [];
		expect(teamId).toBe("t1");
		expect(sent).toMatchObject([
			{
				timeTbd: false,
				startsAt: "2026-10-10T09:00:00.000Z",
				game: { homeAway: "HOME", opponentClubId: "vilar" },
			},
			{
				timeTbd: true,
				startsAt: "2026-10-17T11:00:00.000Z",
				game: { homeAway: "AWAY", opponentClubId: "novo" },
			},
		]);
		expect(onSaved).toHaveBeenCalledWith(2);
	});

	it("warns of a day the team already plays, and refuses a row without an opponent", async () => {
		render(
			<SeasonGrid
				team={team}
				season="2026/2027"
				clubs={[vilar]}
				takenDays={["2026-10-10"]}
				onSaved={vi.fn()}
			/>,
		);
		await userEvent.type(screen.getByLabelText("Data 1"), "2026-10-10");
		expect(screen.getByText("10/10: esta equipa já tem um jogo nesse dia.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Guardar 1 jogo" }));
		expect(screen.getByText("Preencha a data e o adversário de cada linha.")).toBeInTheDocument();
		expect(games.createGames).not.toHaveBeenCalled();
	});
});
