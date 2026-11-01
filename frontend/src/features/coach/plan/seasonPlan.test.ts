import { describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { SeasonPlan } from "@/api/coachPlan";
import { blockOn, mainKind, periodMonths, periodOf, yearRow } from "./seasonPlan";

const plan: SeasonPlan = {
	competitiveStart: "2026-10-03",
	competitiveEnd: "2027-05-29",
	objectives: null,
	questions: null,
	blocks: [
		{
			id: "b1",
			name: "Contenção",
			startsOn: "2026-09-07",
			endsOn: "2026-10-04",
			principles: [],
			objectives: [],
		},
	],
};

const event = (type: TeamEvent["type"]) => ({ type }) as TeamEvent;

describe("seasonPlan", () => {
	it("lines months up by weekday", () => {
		// September 2026 starts on a Tuesday.
		const row = yearRow("2026-09");
		expect(row).toHaveLength(37);
		expect(row[0]).toBeNull();
		expect(row[1]).toBe("2026-09-01");
		expect(row.filter(Boolean)).toHaveLength(30);
	});

	it("shows a game over the training on the same day", () => {
		expect(mainKind([event("TRAINING"), event("GAME")])).toBe("GAME");
		expect(mainKind([])).toBeNull();
	});

	it("finds the block of a day", () => {
		expect(blockOn(plan.blocks, "2026-10-04")?.name).toBe("Contenção");
		expect(blockOn(plan.blocks, "2026-10-05")).toBeNull();
	});

	it("divides the year around the competitive dates", () => {
		expect(periodOf(plan, "2026-09-10")).toBe("PRE_COMPETITIVE");
		expect(periodOf(plan, "2026-12-10")).toBe("COMPETITIVE");
		expect(periodOf(plan, "2027-06-10")).toBe("OFF_SEASON");
		expect(periodOf({ ...plan, competitiveEnd: null }, "2026-12-10")).toBeNull();
	});

	it("counts the months of each period", () => {
		expect(periodMonths(plan, ["2026-09", "2026-10", "2027-05", "2027-06"])).toEqual([
			{ period: "PRE_COMPETITIVE", months: 1 },
			{ period: "COMPETITIVE", months: 2 },
			{ period: "OFF_SEASON", months: 1 },
		]);
	});
});
