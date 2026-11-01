import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SquadAthlete } from "@/api/coachTeams";
import { PlayerRatingsView } from "./PlayerRatingsView";

const api = vi.hoisted(() => ({
	fetchPlayerRatings: vi.fn(),
	savePlayerRating: vi.fn(),
	RATINGS: ["SIM", "PARCIAL", "NAO"],
}));
vi.mock("@/api/coachAnalysis", () => api);
vi.mock("../../referencial/useReferencial", () => ({
	useReferencial: () => ({
		principles: [
			{ code: "P1", name: "Progressão", nivel: "BASICO" },
			{ code: "P2", name: "Mobilidade", nivel: "INTERMEDIARIO" },
		],
	}),
}));

afterEach(cleanup);

const squad = [{ athleteId: "a", name: "Rui" }] as SquadAthlete[];

describe("PlayerRatingsView", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchPlayerRatings.mockResolvedValue([]);
		api.savePlayerRating.mockResolvedValue(undefined);
	});

	it("offers only the princípios the team's level has reached", () => {
		render(<PlayerRatingsView teamId="t" squad={squad} nivel="BASICO" />);
		expect(screen.getByRole("columnheader", { name: "Progressão" })).toBeTruthy();
		expect(screen.queryByRole("columnheader", { name: "Mobilidade" })).toBeNull();
	});

	it("saves a rating for the round in view", async () => {
		render(<PlayerRatingsView teamId="t" squad={squad} nivel="BASICO" />);
		await userEvent.click(screen.getByRole("radio", { name: "2.ª avaliação" }));
		await userEvent.click(screen.getByRole("button", { name: "Parcial" }));
		await waitFor(() =>
			expect(api.savePlayerRating).toHaveBeenCalledWith("t", {
				athleteId: "a",
				principle: "P1",
				round: 2,
				rating: "PARCIAL",
			}),
		);
	});

	it("takes the rating back and says so when saving fails", async () => {
		api.savePlayerRating.mockRejectedValue(new Error("Sem rede"));
		render(<PlayerRatingsView teamId="t" squad={squad} nivel="BASICO" />);
		await userEvent.click(screen.getByRole("button", { name: "Sim" }));
		expect(await screen.findByText("Sem rede")).toBeTruthy();
		expect(screen.getByRole("button", { name: "Sim" }).getAttribute("aria-pressed")).toBe("false");
	});
});
