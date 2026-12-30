import { describe, expect, it } from "vitest";
import type { ExerciseSummary } from "@/api/coachLibrary";
import { exerciseSummary } from "./exerciseFixtures";
import { withFavourite } from "./favourites";

const exercise = (id: string, day: string, favourite = false) =>
	exerciseSummary({ id, updatedAt: `2026-10-${day}T10:00:00Z`, favourite });
const list = [exercise("star", "01", true), exercise("new", "20"), exercise("old", "10")];
const ids = (items: ExerciseSummary[]) => items.map((e) => e.id);

describe("withFavourite", () => {
	it("puts a starred exercise with the others, the newest change first", () => {
		expect(ids(withFavourite(list, "old", true))).toEqual(["old", "star", "new"]);
	});

	it("sends one without its star back to its place", () => {
		expect(ids(withFavourite(list, "star", false))).toEqual(["new", "old", "star"]);
	});

	it("drops it when only the favourites are in sight", () => {
		expect(ids(withFavourite([exercise("star", "01", true)], "star", false, true))).toEqual([]);
	});
});
