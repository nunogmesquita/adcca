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
	injury: null,
	weekLoad: 1840,
	weekChangePercent: 8,
};

function show(athletes: PhysicalAthlete[]) {
	render(
		<MemoryRouter>
			<PhysicalSquadList
				athletes={athletes}
				reportHref={(id) => `/treinador/atletas/${id}/fisico`}
			/>
		</MemoryRouter>,
	);
}

describe("PhysicalSquadList", () => {
	it("shows each athlete's photo", () => {
		show([{ ...base, photoUrl: "https://fotos/ana.jpg" }]);
		expect(document.querySelector('img[src="https://fotos/ana.jpg"]')).not.toBeNull();
	});

	it("shows no birth quarter, maturation or growth phase", () => {
		show([base]);
		expect(screen.queryByText("T3")).not.toBeInTheDocument();
		expect(screen.queryByText("90% da altura final")).toBeNull();
		expect(screen.queryByText("Fase de crescimento")).toBeNull();
	});

	it("shows the week's load and its change for an athlete who may be monitored, linking to the report", () => {
		show([base]);
		expect(screen.getByText("1840 UA esta semana, +8%")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver relatório: Ana Reis" })).toHaveAttribute(
			"href",
			"/treinador/atletas/a1/fisico",
		);
	});

	it("says only unavailable when no detail was given", () => {
		show([
			{
				...base,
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
		expect(screen.getByText("Em recuperação, desde 10/10/2026")).toBeInTheDocument();
		expect(screen.getByText(/Entorse · Regresso previsto: 01\/11\/2026/)).toBeInTheDocument();
	});
});
