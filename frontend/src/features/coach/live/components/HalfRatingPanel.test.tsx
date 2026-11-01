import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HalfRatingPanel } from "./HalfRatingPanel";

const api = vi.hoisted(() => ({
	fetchHalfRatings: vi.fn(),
	saveHalfRating: vi.fn(),
	RATINGS: ["SIM", "PARCIAL", "NAO"],
	TEAM_INDICATORS: ["PASSING"],
}));
const plan = vi.hoisted(() => ({ fetchSeasonPlan: vi.fn() }));
vi.mock("@/api/coachAnalysis", () => api);
vi.mock("@/api/coachPlan", () => plan);
vi.mock("../../referencial/useReferencial", () => ({
	useReferencial: () => ({ principles: [{ code: "P1", name: "Contenção" }] }),
}));

afterEach(cleanup);

const show = () => render(<HalfRatingPanel teamId="t" eventId="g" day="2026-11-07" half={1} />);

describe("HalfRatingPanel", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		api.saveHalfRating.mockResolvedValue({});
	});

	it("rates the team's indicators and the block's princípios", async () => {
		api.fetchHalfRatings.mockResolvedValue([]);
		plan.fetchSeasonPlan.mockResolvedValue({
			blocks: [{ startsOn: "2026-11-01", endsOn: "2026-11-15", principles: ["P1"] }],
		});
		show();
		const row = await screen.findByRole("group", { name: "Contenção" });
		await userEvent.click(within(row).getByRole("button", { name: "Sim" }));
		await waitFor(() =>
			expect(api.saveHalfRating).toHaveBeenCalledWith("t", "g", 1, { P1: "SIM" }),
		);
		expect(screen.getByRole("group", { name: "Continuidade de passe" })).toBeTruthy();
	});

	it("isn't offered with no connection", async () => {
		api.fetchHalfRatings.mockRejectedValue(new Error("offline"));
		plan.fetchSeasonPlan.mockResolvedValue({ blocks: [] });
		const { container } = show();
		await waitFor(() => expect(api.fetchHalfRatings).toHaveBeenCalled());
		expect(container.textContent).toBe("");
	});
});
