import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { AthleteTeamMembership } from "@/api/athletes";
import { AttendanceSection } from "./AttendanceSection";

afterEach(cleanup);

const team = (teamName: string, attended: number, sessions: number): AthleteTeamMembership => ({
	teamId: teamName,
	teamName,
	activityId: "a",
	sport: "Dança Criativa",
	level: "",
	season: "2026/2027",
	jerseyNumber: null,
	position: null,
	sessions,
	attended,
});

describe("AttendanceSection", () => {
	it("counts the trainings of each team that has any recorded", () => {
		render(
			<AttendanceSection
				teams={[team("Iniciação", 9, 12), team("Coro", 1, 1), team("Xadrez", 0, 0)]}
			/>,
		);
		expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual([
			"Iniciação (Dança Criativa)9 de 12 treinos",
			"Coro (Dança Criativa)1 de 1 treino",
		]);
	});
});
