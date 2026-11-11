import { describe, expect, it } from "vitest";
import {
	CONQUISTAS,
	type Conquista,
	firstSeason,
	resultsOf,
	sportsWithResults,
	titlesOf,
} from "./conquistas";

const title = (season: string, sport: Conquista["sport"]): Conquista => ({
	sport,
	tier: "title",
	name: `Título ${season}`,
	season,
	honour: "Campeão distrital",
	ageGroup: "Iniciados",
});

const LIST: readonly Conquista[] = [
	{ sport: "chess", tier: "participation", name: "Torneio" },
	title("2017/2018", "futsal"),
	title("2024/2025", "volleyball"),
	title("2020/2021", "futsal"),
	title("2014/2015", "futsal"),
];

describe("conquistas", () => {
	it("every title in the club's data has a season and a banner line", () => {
		for (const entry of titlesOf()) {
			expect(entry.season).toMatch(/^\d{4}\/\d{4}$/);
			expect(entry.honour).not.toBe("");
			expect(entry.ageGroup).not.toBe("");
		}
	});

	it("keeps a banner for titles only", () => {
		expect(titlesOf(CONQUISTAS).every((entry) => entry.tier === "title")).toBe(true);
	});

	it("lists titles newest first", () => {
		expect(titlesOf(LIST).map((entry) => entry.season)).toEqual([
			"2024/2025",
			"2020/2021",
			"2017/2018",
			"2014/2015",
		]);
	});

	it("filters one sport's tier", () => {
		expect(resultsOf("futsal", "title", LIST).map((entry) => entry.season)).toEqual([
			"2020/2021",
			"2017/2018",
			"2014/2015",
		]);
		expect(resultsOf("chess", "final", LIST)).toEqual([]);
	});

	it("orders sports by title count", () => {
		expect(sportsWithResults(LIST)).toEqual(["futsal", "volleyball", "chess"]);
	});

	it("finds the earliest season and ignores undated results", () => {
		expect(firstSeason(LIST)).toBe("2014/2015");
		expect(firstSeason([{ sport: "chess", tier: "participation", name: "Torneio" }])).toBe(
			undefined,
		);
	});
});
