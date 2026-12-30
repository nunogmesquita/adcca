import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { MyTeam } from "@/api/coachTeams";
import { TeamCard } from "./TeamCard";

afterEach(() => {
	cleanup();
});

const team: MyTeam = {
	id: "t1",
	name: "Iniciados A",
	sport: "Futsal",
	level: "Iniciados",
	athleteCount: 14,
	schedule: [
		{ weekday: "MONDAY", startTime: "20:15", endTime: "21:15" },
		{ weekday: "THURSDAY", startTime: "20:15", endTime: "21:15" },
	],
	competitionSummary: { competitionName: "Liga", phase: "Fase de Campeão", position: 2 },
};

function show(value: MyTeam) {
	return render(
		<MemoryRouter>
			<TeamCard team={value} />
		</MemoryRouter>,
	);
}

describe("TeamCard", () => {
	it("is one link to the team that can be opened in a new tab", () => {
		show(team);

		expect(screen.getByRole("link")).toHaveAttribute("href", "/treinador/equipas/t1");
	});

	it("shows the team, its squad size, training slots and standing", () => {
		show(team);

		expect(screen.getByRole("heading", { name: "Iniciados A" })).toBeInTheDocument();
		expect(screen.getByText("Futsal · Iniciados")).toBeInTheDocument();
		expect(screen.getByText("14 atletas")).toBeInTheDocument();
		expect(screen.getByText("Seg 20:15–21:15")).toBeInTheDocument();
		expect(screen.getByText("Qui 20:15–21:15")).toBeInTheDocument();
		expect(screen.getByText("Liga · Fase de Campeão · 2º lugar")).toBeInTheDocument();
	});

	it("names a weekend training day too", () => {
		show({ ...team, schedule: [{ weekday: "SATURDAY", startTime: "10:00", endTime: "11:30" }] });

		expect(screen.getByText("Sáb 10:00–11:30")).toBeInTheDocument();
	});

	it("says '1 atleta' for a single athlete", () => {
		show({ ...team, athleteCount: 1 });

		expect(screen.getByText("1 atleta")).toBeInTheDocument();
	});

	it("leaves out the schedule and standing when there are none", () => {
		show({ ...team, schedule: [], competitionSummary: null });

		expect(screen.queryByRole("listitem")).toBeNull();
		expect(screen.queryByText(/Liga/)).toBeNull();
	});

	it("shows only the league when the team has no position yet", () => {
		show({ ...team, competitionSummary: { competitionName: "Liga", phase: null, position: null } });

		expect(screen.getByText("Liga")).toBeInTheDocument();
		expect(screen.queryByText(/lugar/)).toBeNull();
	});
});
