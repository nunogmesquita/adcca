import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SeasonGameLog } from "@/api/coachGameExtras";
import { ev } from "../liveFixtures";
import { TrainedPlayedView } from "./TrainedPlayedView";

const api = vi.hoisted(() => ({ fetchTrained: vi.fn(), fetchPlayerRatings: vi.fn() }));
vi.mock("@/api/coachAnalysis", () => api);
vi.mock("../../plan/usePlan", () => ({
	usePlan: () => ({
		plan: {
			questions: "Sofremos menos em transição?",
			blocks: [{ id: "b1", name: "Contenção", startsOn: "2026-10-01", endsOn: "2026-10-31" }],
		},
	}),
}));

afterEach(cleanup);

const logs = [
	{
		eventId: "g1",
		startsAt: "2026-10-10T11:00:00Z",
		opponent: "GD Vilar",
		halfMinutes: 25,
		events: [
			ev({ type: "GOAL", team: "THEM", outcome: "CONTRA_ATAQUE" }),
			ev({ type: "GOAL", team: "THEM", outcome: "CONTRA_ATAQUE" }),
		],
	},
] as SeasonGameLog[];

const trained = {
	sessions: 4,
	exercises: 10,
	classified: 8,
	moments: { TRANSICAO_ATAQUE_DEFESA: 20, ORGANIZACAO_DEFENSIVA: 300 },
	principles: {},
	fundamentos: {},
};

describe("TrainedPlayedView", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchTrained.mockResolvedValue(trained);
		api.fetchPlayerRatings.mockResolvedValue([{ round: 1 }]);
	});

	it("puts goals beside minutes and words the gap as a prompt", async () => {
		render(<TrainedPlayedView teamId="t" logs={logs} rates />);
		expect(await screen.findByText(/Vale a pena falar disto/)).toBeTruthy();
		expect(screen.getByText(/Isto é uma pista, não uma causa/)).toBeTruthy();
		expect(screen.getByText("Sofremos menos em transição?")).toBeTruthy();
		expect(screen.getByText("80%")).toBeTruthy();
		await waitFor(() => expect(screen.getByText("1 de 3")).toBeTruthy());
	});

	it("asks for the block's dates when a block is chosen", async () => {
		render(<TrainedPlayedView teamId="t" logs={logs} rates={false} />);
		await screen.findByText(/Vale a pena falar disto/);
		await userEvent.selectOptions(screen.getByRole("combobox"), "b1");
		await waitFor(() =>
			expect(api.fetchTrained).toHaveBeenLastCalledWith("t", "2026-10-01", "2026-10-31"),
		);
	});
});
