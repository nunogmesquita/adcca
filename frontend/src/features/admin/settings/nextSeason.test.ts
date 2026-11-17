import { describe, expect, it } from "vitest";
import { nextSeason } from "./nextSeason";

describe("nextSeason", () => {
	it("is the season after the latest, whatever order they come in", () => {
		expect(nextSeason(["2025/2026", "2026/2027", "2024/2025"])).toEqual({
			name: "2027/2028",
			previous: "2026/2027",
		});
	});

	it("ignores names that are not seasons", () => {
		expect(nextSeason(["WA-TEST", "2026/2028", "2025/2026"]).name).toBe("2026/2027");
	});

	it("starts with the season running today when there is none", () => {
		expect(nextSeason([], new Date(2026, 10, 17))).toEqual({ name: "2026/2027", previous: null });
		expect(nextSeason([], new Date(2027, 2, 1)).name).toBe("2026/2027");
	});
});
