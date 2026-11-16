import { describe, expect, it } from "vitest";
import type { AdminGame } from "@/api/adminGames";
import { clampWeek, defaultWeek, lacksResult, seasonWeeks } from "./weekGames";

describe("weekGames", () => {
	it("opens on the weekend just gone on weekdays, and on this one at the weekend", () => {
		expect(defaultWeek("2026-11-13")).toBe("2026-11-02"); // Friday
		expect(defaultWeek("2026-11-09")).toBe("2026-11-02"); // Monday
		expect(defaultWeek("2026-11-14")).toBe("2026-11-09"); // Saturday
		expect(defaultWeek("2026-11-15")).toBe("2026-11-09"); // Sunday
	});

	it("keeps the week inside the season, 1 August to 31 July", () => {
		expect(seasonWeeks("2026/2027")).toEqual({ first: "2026-07-27", last: "2027-07-26" });
		expect(clampWeek("2026-07-20", "2026/2027")).toBe("2026-07-27");
		expect(clampWeek("2026-11-09", "2026/2027")).toBe("2026-11-09");
		expect(clampWeek("2027-08-02", "2026/2027")).toBe("2027-07-26");
		expect(clampWeek("2026-11-09", "")).toBe("2026-11-09");
	});

	it("flags a game that ended without a score, unless it was postponed", () => {
		const game = (status: string, goalsFor: number | null) =>
			({
				event: { endsAt: "2026-11-08T11:30:00Z", game: { status, result: { goalsFor } } },
			}) as unknown as AdminGame;
		const now = Date.parse("2026-11-09T09:00:00Z");
		expect(lacksResult(game("SCHEDULED", null), now)).toBe(true);
		expect(lacksResult(game("SCHEDULED", 2), now)).toBe(false);
		expect(lacksResult(game("POSTPONED", null), now)).toBe(false);
		expect(lacksResult(game("SCHEDULED", null), Date.parse("2026-11-08T10:00:00Z"))).toBe(false);
	});
});
