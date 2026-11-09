import { describe, expect, it } from "vitest";
import { teamStaffFunctions } from "./coachTeams";

describe("teamStaffFunctions", () => {
	it("offers no goalkeeper coach to a team without goalkeepers", () => {
		expect(teamStaffFunctions(true)).toContain("TREINADOR_GR");
		expect(teamStaffFunctions(false)).not.toContain("TREINADOR_GR");
		expect(teamStaffFunctions(false, ["TREINADOR_GR", "DELEGADO"])).toEqual(["DELEGADO"]);
	});
});
