import { describe, expect, it } from "vitest";
import { programSteps } from "./programSteps";

describe("programSteps", () => {
	it("shows the new-child path until the parent chooses", () => {
		expect(
			programSteps({ existingAthlete: false, editionLabel: "Dias" }).map((s) => s.key),
		).toEqual(["childType", "childInfo", "parent", "edition", "summary"]);
	});

	it("swaps the child and parent details for verification for existing athletes", () => {
		const steps = programSteps({
			existingAthlete: true,
			editionLabel: "Dias",
			withEditionCards: true,
		});
		expect(steps.map((s) => s.key)).toEqual([
			"editionCards",
			"childType",
			"athleteSearch",
			"edition",
			"summary",
		]);
		expect(steps.find((s) => s.key === "edition")?.label).toBe("Dias");
	});
});
