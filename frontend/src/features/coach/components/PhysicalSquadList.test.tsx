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
	consent: true,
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

	it("shows an open injury with what happened and when they are due back", () => {
		show([
			{
				...base,
				injury: {
					id: "i1",
					startedOn: "2026-10-10",
					description: "Entorse",
					expectedReturn: "2026-11-01",
				},
			},
		]);
		expect(screen.getByText("Lesionado desde 10/10/2026")).toBeInTheDocument();
		expect(screen.getByText(/Entorse · Regresso previsto: 01\/11\/2026/)).toBeInTheDocument();
	});
});
