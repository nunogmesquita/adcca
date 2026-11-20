import { describe, expect, it } from "vitest";
import { inSeason, seasonBounds, seasonOfDate } from "./seasonBounds";

describe("seasonBounds", () => {
	it("runs from 1 August to 31 July", () => {
		expect(seasonBounds("2026/2027")).toEqual({ from: "2026-08-01", to: "2027-07-31" });
		expect(seasonBounds("Verão")).toBeNull();
	});

	it("tells whether a date is in the season", () => {
		expect(inSeason("2026-08-01", "2026/2027")).toBe(true);
		expect(inSeason("2027-07-31", "2026/2027")).toBe(true);
		expect(inSeason("2026-07-31", "2026/2027")).toBe(false);
		expect(inSeason("2027-08-01", "2026/2027")).toBe(false);
	});
});

describe("seasonOfDate", () => {
	it("turns over on 1 August", () => {
		expect(seasonOfDate("2027-07-31")).toBe("2026/2027");
		expect(seasonOfDate("2027-08-01")).toBe("2027/2028");
	});
});
