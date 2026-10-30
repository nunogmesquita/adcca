import { describe, expect, it } from "vitest";
import {
	CONQUISTAS,
	type Conquista,
	findTitle,
	firstSeason,
	neighbouringTitles,
	resultsOf,
	sportsWithResults,
	titlesOf,
} from "./conquistas";

const title = (season: string, sport: Conquista["sport"], slug?: string): Conquista => ({
	sport,
	tier: "title",
	name: `Título ${season}`,
	season,
	honour: "Campeão distrital",
	ageGroup: "Iniciados",
	slug,
});

const LIST: readonly Conquista[] = [
	{ sport: "chess", tier: "participation", name: "Torneio" },
	title("2017/2018", "futsal", "futsal-2017"),
	title("2024/2025", "volleyball", "voleibol-2024"),
	title("2020/2021", "futsal"),
	title("2014/2015", "futsal", "futsal-2014"),
];

describe("conquistas", () => {
	it("every title in the club's data has a season and a banner line", () => {
		for (const entry of titlesOf()) {
			expect(entry.season).toMatch(/^\d{4}\/\d{4}$/);
			expect(entry.honour).not.toBe("");
			expect(entry.ageGroup).not.toBe("");
		}
	});

	it("no two title pages share a slug", () => {
		const slugs = titlesOf().flatMap((entry) => entry.slug ?? []);
		expect(new Set(slugs).size).toBe(slugs.length);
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

	it("finds a title by slug", () => {
		expect(findTitle("futsal-2017", LIST)?.season).toBe("2017/2018");
		expect(findTitle("nada", LIST)).toBeUndefined();
		expect(findTitle(undefined, LIST)).toBeUndefined();
	});

	it("skips titles without a page when finding neighbours", () => {
		const current = findTitle("futsal-2017", LIST);
		if (!current) throw new Error("missing fixture");

		const { previous, next } = neighbouringTitles(current, LIST);

		expect(previous?.slug).toBe("futsal-2014");
		expect(next?.slug).toBe("voleibol-2024");
	});
});
