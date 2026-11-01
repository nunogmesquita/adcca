import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssessmentSummary, FitnessComparison, PhysicalAthlete } from "@/api/coachPhysical";
import { FitnessComparisonPanel } from "./FitnessComparisonPanel";

const api = vi.hoisted(() => ({ fetchFitnessComparison: vi.fn() }));
vi.mock("@/api/coachPhysical", () => api);

const session = (id: string, assessedOn: string): AssessmentSummary => ({
	id,
	assessedOn,
	title: null,
	window: null,
	retestOf: null,
	athletes: 2,
	values: 2,
});

const athlete: PhysicalAthlete = {
	athleteId: "a1",
	name: "Rui",
	jerseyNumber: 7,
	birthDate: "2013-02-10",
	consent: true,
	injury: null,
	weekLoad: null,
	weekChangePercent: null,
	maturity: {
		status: "ESTIMATED",
		percentOfAdultHeight: 90,
		predictedAdultHeight: 178,
		growthPhase: true,
	},
};

const comparison: FitnessComparison = {
	fromDate: "2026-09-01",
	toDate: "2026-12-01",
	protocolChanged: false,
	metrics: [
		{
			metricId: "cmj",
			name: "CMJ",
			unit: "cm",
			higherIsBetter: true,
			smallestWorthwhileChange: 0.5,
			typicalError: null,
			players: [
				{
					athleteId: "a1",
					name: "Rui",
					before: 30,
					after: 32,
					change: 2,
					verdict: "IMPROVED",
					percentile: 72,
				},
			],
		},
		{
			metricId: "s10",
			name: "Sprint 10 m",
			unit: "s",
			higherIsBetter: false,
			smallestWorthwhileChange: 0.02,
			typicalError: 0.03,
			players: [
				{
					athleteId: "a1",
					name: "Rui",
					before: 1.92,
					after: 1.91,
					change: -0.01,
					verdict: "NOISE",
					percentile: null,
				},
			],
		},
	],
};

const sessions = [session("t1", "2026-09-01"), session("t2", "2026-12-01")];

function show(assessments = sessions, showGrowth = true) {
	render(
		<FitnessComparisonPanel
			teamId="t"
			assessments={assessments}
			athletes={[athlete]}
			showGrowth={showGrowth}
		/>,
	);
}

beforeEach(() => {
	api.fetchFitnessComparison.mockReset();
	api.fetchFitnessComparison.mockResolvedValue(comparison);
});
afterEach(cleanup);

describe("FitnessComparisonPanel", () => {
	it("waits for two sessions", () => {
		show([sessions[0] as AssessmentSummary]);
		expect(screen.getByText(/quando houver duas avaliações/)).toBeInTheDocument();
		expect(api.fetchFitnessComparison).not.toHaveBeenCalled();
	});

	it("compares the two latest sessions and shows each player against the noise", async () => {
		show();
		const row = (await screen.findByRole("rowheader", { name: "Rui" })).closest("tr");
		expect(api.fetchFitnessComparison).toHaveBeenCalledWith("t", "t1", "t2");
		const cells = within(row as HTMLElement);
		expect(cells.getByText("T1")).toBeInTheDocument();
		expect(cells.getByText("90% da altura final")).toBeInTheDocument();
		expect(cells.getByText("Fase de crescimento")).toBeInTheDocument();
		expect(cells.getByText("Melhoria real")).toBeInTheDocument();
		expect(cells.getByText("+2")).toBeInTheDocument();
		expect(cells.getByText("P72")).toBeInTheDocument();
		expect(screen.getByText(/ainda não repetiu este teste/)).toBeInTheDocument();
	});

	it("moves to another test, and says when a retest gave the noise", async () => {
		show();
		fireEvent.click(await screen.findByRole("radio", { name: "Sprint 10 m" }));
		expect(await screen.findByText("Dentro do ruído")).toBeInTheDocument();
		expect(screen.getByText(/medido no reteste da equipa/)).toBeInTheDocument();
	});

	it("warns when the two sessions were run differently", async () => {
		api.fetchFitnessComparison.mockResolvedValue({ ...comparison, protocolChanged: true });
		show();
		expect(await screen.findByText(/protocolos diferentes/)).toBeInTheDocument();
	});

	it("leaves growth out for other sports", async () => {
		show(sessions, false);
		await screen.findByRole("rowheader", { name: "Rui" });
		expect(screen.queryByText("Maturação")).not.toBeInTheDocument();
	});

	it("says why a comparison could not load", async () => {
		api.fetchFitnessComparison.mockRejectedValue(new Error("Sem acesso"));
		show();
		expect(await screen.findByText("Sem acesso")).toBeInTheDocument();
	});
});
