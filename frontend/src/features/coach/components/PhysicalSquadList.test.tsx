import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { PhysicalAthlete } from "@/api/coachPhysical";
import { PhysicalSquadList } from "./PhysicalSquadList";

afterEach(cleanup);

const base: PhysicalAthlete = {
	athleteId: "a1",
	name: "Ana Reis",
	jerseyNumber: 7,
	birthDate: "2013-08-10",
	consent: true,
	injury: null,
	weekLoad: 1840,
	weekChangePercent: 8,
	maturity: null,
};

function show(athletes: PhysicalAthlete[], showBirthQuarter = false) {
	render(
		<MemoryRouter>
			<PhysicalSquadList
				athletes={athletes}
				reportHref={(id) => `/treinador/atletas/${id}/fisico`}
				showBirthQuarter={showBirthQuarter}
			/>
		</MemoryRouter>,
	);
}

describe("PhysicalSquadList", () => {
	it("shows the birth quarter and the maturation, with the growth phase marked", () => {
		const maturity = {
			status: "ESTIMATED" as const,
			percentOfAdultHeight: 90,
			predictedAdultHeight: 178,
			growthPhase: true,
		};
		show([{ ...base, maturity }], true);
		expect(screen.getByText("T3")).toBeInTheDocument();
		expect(screen.getByText("90% da altura final")).toBeInTheDocument();
		expect(screen.getByText("Fase de crescimento")).toBeInTheDocument();
	});

	it("leaves the birth quarter out for other sports", () => {
		show([base]);
		expect(screen.queryByText("T3")).not.toBeInTheDocument();
	});

	it("shows the week's load and its change for an athlete who may be monitored, linking to the report", () => {
		show([base]);
		expect(screen.getByText("1840 UA esta semana, +8%")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver relatório: Ana Reis" })).toHaveAttribute(
			"href",
			"/treinador/atletas/a1/fisico",
		);
	});

	it("says an athlete has no authorization instead of showing a load", () => {
		show([{ ...base, consent: false, weekLoad: null, weekChangePercent: null }]);
		expect(screen.getByText("Sem autorização")).toBeInTheDocument();
		expect(screen.queryByText("Carga alta")).not.toBeInTheDocument();
	});

	it("says only unavailable without consent", () => {
		show([
			{
				...base,
				consent: false,
				injury: {
					id: "i1",
					startedOn: "2026-10-10",
					description: null,
					expectedReturn: null,
					stage: null,
				},
			},
		]);
		expect(screen.getByText("Indisponível desde 10/10/2026")).toBeInTheDocument();
	});

	it("shows an open injury with what happened and when they are due back", () => {
		show([
			{
				...base,
				injury: {
					id: "i1",
					startedOn: "2026-10-10",
					description: "Entorse",
					expectedReturn: "2026-11-01",
					stage: 3,
				},
			},
		]);
		expect(screen.getByText("Etapa 3, desde 10/10/2026")).toBeInTheDocument();
		expect(screen.getByText(/Entorse · Regresso previsto: 01\/11\/2026/)).toBeInTheDocument();
	});
});
