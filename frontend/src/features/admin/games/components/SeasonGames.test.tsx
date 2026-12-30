import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SeasonGames } from "./SeasonGames";

const api = vi.hoisted(() => ({ fetchGameTeams: vi.fn(), fetchTeamGames: vi.fn() }));
vi.mock("@/api/adminGames", () => api);
vi.mock("@/api/opponentClubs", () => ({ fetchClubs: vi.fn().mockResolvedValue([]) }));

beforeEach(() => {
	api.fetchGameTeams.mockResolvedValue([{ id: "t1", name: "Benjamins A", sport: "Futsal" }]);
});

describe("SeasonGames", () => {
	it("says the team has no games yet", async () => {
		api.fetchTeamGames.mockResolvedValue([]);
		render(<SeasonGames season="2026/2027" teamId="t1" onTeam={() => {}} />);

		expect(await screen.findByText("Ainda sem jogos nesta época.")).toBeInTheDocument();
	});

	it("offers to try again when the games can't be loaded", async () => {
		api.fetchTeamGames.mockRejectedValueOnce(new Error("Sem resposta.")).mockResolvedValue([]);
		render(<SeasonGames season="2026/2027" teamId="t1" onTeam={() => {}} />);

		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByText("Ainda sem jogos nesta época.")).toBeInTheDocument();
	});
});
