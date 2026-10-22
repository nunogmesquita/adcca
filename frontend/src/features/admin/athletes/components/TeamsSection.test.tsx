import { render, screen } from "@testing-library/react";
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
			setAthleteTeams={vi.fn()}
			setError={vi.fn()}
		/>,
	);
}

describe("TeamsSection", () => {
	it("should offer the teams of every level of the sport, not only the enrolled level", () => {
		renderSection([team("t1", "Equipa A", "Petizes"), team("t2", "Equipa B", "Traquinas")]);

		expect(screen.getByRole("option", { name: "Equipa A — Petizes" })).toBeInTheDocument();
		expect(screen.getByRole("option", { name: "Equipa B — Traquinas" })).toBeInTheDocument();
	});
});
