import { describe, expect, it } from "vitest";
import { type CampAnswers, campRequest, EMPTY_CAMP_ANSWERS, guardianText } from "./campAnswers";

const typed: CampAnswers = {
	...EMPTY_CAMP_ANSWERS,
	childName: "Ana Costa",
	childBirthDate: "2017-03-02",
	parent: { name: "Rui Costa", email: "rui@example.com", phone: "" },
	editionId: "e1",
};

describe("campAnswers", () => {
	it("sends a new child with their guardian, leaving out what is blank", () => {
		expect(campRequest(typed)).toEqual({
			editionId: "e1",
			childName: "Ana Costa",
			childBirthDate: "2017-03-02",
			observations: undefined,
			parentName: "Rui Costa",
			parentEmail: "rui@example.com",
			parentPhone: undefined,
		});
		expect(guardianText(typed)).toBe("Rui Costa (rui@example.com)");
	});

	it("sends an athlete by their record, even when a guardian had been typed before", () => {
		const athlete = { ...typed, isAdccaAthlete: true, athleteId: "a1", observations: "Alergia" };

		expect(campRequest(athlete)).toEqual({
			editionId: "e1",
			athleteId: "a1",
			childName: "Ana Costa",
			childBirthDate: "2017-03-02",
			observations: "Alergia",
		});
		expect(guardianText(athlete)).toBe("-");
	});
});
