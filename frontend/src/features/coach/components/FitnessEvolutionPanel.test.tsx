import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FitnessMetricEvolution } from "@/api/coachPhysical";
import { FitnessEvolutionPanel } from "./FitnessEvolutionPanel";

const api = vi.hoisted(() => ({ fetchFitnessEvolution: vi.fn() }));
vi.mock("@/api/coachPhysical", () => api);

const sprint: FitnessMetricEvolution = {
	metricId: "m1",
	code: "SPRINT_10",
	name: "Sprint 10 m",
	unit: "s",
	higherIsBetter: false,
	typicalError: null,
	protocolChanged: false,
	averages: [
		{ date: "2026-09-12", value: 1.96 },
		{ date: "2026-12-16", value: 1.93 },
	],
	players: [
		{
			athleteId: "a1",
			name: "Ana Reis",
			photoUrl: null,
			points: [{ date: "2026-12-16", value: 2 }],
			change: null,
			verdict: null,
			percentile: null,
		},
		{
			athleteId: "a2",
			name: "Tomás Leal",
			photoUrl: null,
			points: [
				{ date: "2026-09-12", value: 1.98 },
				{ date: "2026-12-16", value: 1.91 },
			],
			change: -0.07,
			verdict: "IMPROVED",
			percentile: 72,
		},
	],
};
const jump: FitnessMetricEvolution = {
	...sprint,
	metricId: "m2",
	code: "SALTO_HORIZONTAL",
	name: "Salto horizontal",
	unit: "cm",
	higherIsBetter: true,
	protocolChanged: true,
};

const show = () => render(<FitnessEvolutionPanel teamId="t1" teamName="Iniciados A" />);

beforeEach(() => {
	api.fetchFitnessEvolution.mockReset().mockResolvedValue([sprint, jump]);
});
afterEach(cleanup);

describe("FitnessEvolutionPanel", () => {
	it("shows each player's last result and change, with the same decimals", async () => {
		show();
		const row = (await screen.findByRole("button", { name: "Tomás Leal" })).closest("tr");
		const cells = within(row as HTMLElement).getAllByRole("cell");
		expect(cells.map((cell) => cell.textContent)).toEqual(["", "1,91", "Melhorou-0,07", "P72"]);
		const single = screen.getByRole("button", { name: "Ana Reis" }).closest("tr") as HTMLElement;
		expect(within(single).getByText("2,00")).toBeInTheDocument();
		expect(within(single).getByText("Um só resultado")).toBeInTheDocument();
	});

	it("charts a player with an evolution first, then the one chosen", async () => {
		show();
		expect(
			await screen.findByRole("heading", { name: "Tomás Leal, Sprint 10 m" }),
		).toBeInTheDocument();
		expect(screen.getByText("Em s, menos é melhor")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Ana Reis" }));
		expect(screen.getByRole("heading", { name: "Ana Reis, Sprint 10 m" })).toBeInTheDocument();
	});

	it("changes test, warning when its sessions were run differently", async () => {
		show();
		await userEvent.click(await screen.findByRole("radio", { name: "Salto horizontal" }));
		expect(screen.getByText("Em cm, mais é melhor")).toBeInTheDocument();
		expect(screen.getByText(/protocolos diferentes/)).toBeInTheDocument();
	});

	it("says when there is nothing yet, and why it could not load", async () => {
		api.fetchFitnessEvolution.mockResolvedValue([]);
		show();
		expect(await screen.findByText(/A evolução aparece quando/)).toBeInTheDocument();
		cleanup();
		api.fetchFitnessEvolution.mockRejectedValue(new Error("Sem ligação"));
		show();
		await waitFor(() => expect(screen.getByText("Sem ligação")).toBeInTheDocument());
	});
});
