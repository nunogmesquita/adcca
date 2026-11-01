import { describe, expect, it } from "vitest";
import { daysToGame, matchDayLabel, suggestedEmphasis } from "./matchDay";

// Saturday the 7th and Saturday the 14th.
const games = new Set(["2026-11-07", "2026-11-14"]);

describe("matchDay", () => {
	it("counts down to the game", () => {
		expect(matchDayLabel("2026-11-03", games)).toBe("J-4");
		expect(matchDayLabel("2026-11-07", games)).toBe("J");
	});

	it("counts up after a game while the next one is further away", () => {
		expect(matchDayLabel("2026-11-08", games)).toBe("J+1");
		expect(matchDayLabel("2026-11-09", games)).toBe("J+2");
		expect(matchDayLabel("2026-11-10", games)).toBe("J-4");
		expect(matchDayLabel("2026-11-11", games)).toBe("J-3");
	});

	it("says nothing with no game near", () => {
		expect(matchDayLabel("2026-11-20", new Set())).toBeNull();
		expect(daysToGame("2026-11-20", new Set())).toBeNull();
	});

	it("suggests the UEFA C emphasis for the week", () => {
		expect(suggestedEmphasis(2, 4)).toBe("COORDINATION_AGILITY");
		expect(suggestedEmphasis(3, 5)).toBe("RECOVERY");
		expect(suggestedEmphasis(2, 3)).toBeNull();
		expect(suggestedEmphasis(1, 4)).toBeNull();
		expect(suggestedEmphasis(2, null)).toBeNull();
	});
});
