import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { gameEvent } from "@/features/coach/calendar/gameFixtures";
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

	it("writes each game home side first, with both crests beside their teams", async () => {
		const event = gameEvent({ homeAway: "HOME", opponent: "GD Vilar", opponentInitials: "GV" });
		api.fetchTeamGames.mockResolvedValue([{ teamId: "t1", event }]);
		render(<SeasonGames season="2026/2027" teamId="t1" onTeam={() => {}} />);

		const row = await screen.findByRole("button", { name: /ADCCA vs GD Vilar/ });
		const ours = within(row).getByText("ADCCA").previousElementSibling;
		expect(ours?.querySelector("img")?.getAttribute("src")).toContain("logo-adcca");
		expect(within(row).getByText("GD Vilar").previousElementSibling).toHaveTextContent("GV");
	});

	it("offers to try again when the games can't be loaded", async () => {
		api.fetchTeamGames.mockRejectedValueOnce(new Error("Sem resposta.")).mockResolvedValue([]);
		render(<SeasonGames season="2026/2027" teamId="t1" onTeam={() => {}} />);

		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByText("Ainda sem jogos nesta época.")).toBeInTheDocument();
	});
});
