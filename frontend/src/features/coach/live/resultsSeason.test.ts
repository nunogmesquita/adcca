import { describe, expect, it } from "vitest";
import type { SeasonGameResult } from "@/api/coachGameExtras";
import { resultsSeasonOf } from "./resultsSeason";

const game = (
	won: number | null,
	lost: number | null,
	calledUp: string[] = [],
	played: string[] = [],
	sets: [number, number][] = [],
): SeasonGameResult => ({
	eventId: `g${Math.random()}`,
	startsAt: "2026-10-03T09:00:00Z",
	opponent: "X",
	homeAway: "HOME",
	official: true,
	result: {
		goalsFor: won,
		goalsAgainst: lost,
		extraTimeFor: null,
		extraTimeAgainst: null,
		penaltiesFor: null,
		penaltiesAgainst: null,
		sets: sets.map(([pointsFor, pointsAgainst]) => ({ pointsFor, pointsAgainst })),
	},
	calledUp,
	played,
});

describe("resultsSeasonOf", () => {
	it("adds up the record, the sets and the points of the games with a result", () => {
		const { totals } = resultsSeasonOf([
			game(
				3,
				1,
				[],
				[],
				[
					[25, 20],
					[25, 18],
					[20, 25],
					[25, 10],
				],
			),
			game(
				0,
				2,
				[],
				[],
				[
					[20, 25],
					[22, 25],
				],
			),
			game(null, null),
		]);
		expect(totals).toEqual({
			games: 2,
			wins: 1,
			losses: 1,
			setsWon: 3,
			setsLost: 3,
			pointsFor: 137,
			pointsAgainst: 123,
		});
	});

	it("counts call-ups of every game and games played, most played first", () => {
		const { players } = resultsSeasonOf([
			game(2, 0, ["a", "b"], ["b"]),
			game(null, null, ["a", "b"], ["a", "b"]),
			game(1, 2, ["a"], []),
		]);
		expect(players).toEqual([
			{ athleteId: "b", calledUp: 2, played: 2 },
			{ athleteId: "a", calledUp: 3, played: 1 },
		]);
	});
});
