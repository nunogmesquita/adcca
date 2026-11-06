import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AthleteDetail } from "@/api/athletes";
import type { Team } from "@/api/teams";
import { TeamsSection } from "./TeamsSection";

vi.mock("@/api/teams", () => ({
	addAthletesToTeam: vi.fn(),
	removeAthleteFromTeam: vi.fn(),
}));

function team(id: string, name: string, level: string): Team {
	return {
		id,
		name,
		activityId: `act-${id}`,
		sport: "Futsal",
		level,
		coaches: [],
		athletes: [],
		schedule: [],
	};
}

const athlete = {
	enrollmentHistory: [
		{
			selections: [{ enrollmentId: "enr-1", sport: "Futsal", level: "Petizes", status: "ACTIVE" }],
		},
	],
} as unknown as AthleteDetail;

function renderSection(teams: Team[]) {
	return render(
		<TeamsSection
			athlete={athlete}
			athleteId="ath-1"
			athleteTeams={[]}
			availableTeamsByActivity={{ Futsal: teams }}
			assigningTeam={null}
			setAssigningTeam={vi.fn()}
			onTeamsChanged={vi.fn()}
			setError={vi.fn()}
		/>,
	);
}

describe("TeamsSection", () => {
	it("offers the athlete's own escalão first and other escalões apart, for playing up", () => {
		renderSection([team("t2", "Equipa B", "Traquinas"), team("t1", "Equipa A", "Petizes")]);

		const own = screen.getByRole("group", { name: "Escalão do atleta (Petizes)" });
		expect(within(own).getByRole("option", { name: "Equipa A" })).toBeInTheDocument();
		const others = screen.getByRole("group", { name: "Outros escalões (jogar acima)" });
		expect(
			within(others).getByRole("option", { name: "Equipa B — Traquinas" }),
		).toBeInTheDocument();
	});
});
