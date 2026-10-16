import { describe, expect, it } from "vitest";
import type { SeasonGameLog } from "@/api/coachGameExtras";
import { ev, starters } from "./liveFixtures";
import { formatVideoTime, parseVideoTime, percent, seasonOf, videoSecond } from "./seasonStats";

const goal = (team: "US" | "THEM", athleteId: string | null = null) =>
	ev({ type: "GOAL", team, outcome: "JOGADA", athleteId, second: 60 });

const log = (events: ReturnType<typeof ev>[], opponent = "Rival"): SeasonGameLog => ({
	eventId: opponent,
	startsAt: "2026-10-17T09:00:00Z",
	opponent,
	halfMinutes: 25,
	events: [
		...events,
		ev({ type: "END_HALF", half: 1, second: 1500 }),
		ev({ type: "END_HALF", half: 2, second: 1500 }),
	],
});

describe("seasonOf", () => {
	it("adds up results, goals and the team's counts across games", () => {
		const { totals } = seasonOf([
			log([goal("US"), goal("US"), goal("THEM"), ev({ type: "FOUL", team: "US" })], "A"),
			log([goal("THEM"), ev({ type: "SHOT", team: "US", outcome: "ENQUADRADO" })], "B"),
			log([goal("US"), goal("THEM")], "C"),
		]);
		expect(totals).toMatchObject({
			games: 3,
			wins: 1,
			draws: 1,
			losses: 1,
			goalsFor: 3,
			goalsAgainst: 3,
		});
		expect(totals.us).toMatchObject({ shots: 4, onTarget: 4, fouls: 1 });
		expect(totals.them.shots).toBe(3);
	});

	it("adds up each player across games, most minutes first", () => {
		const { players } = seasonOf([
			log(
				[
					...starters("a", "b", "c", "d", "e"),
					goal("US", "a"),
					ev({ type: "SUBSTITUTION", athleteId: "e", athleteInId: "f", half: 1, second: 600 }),
				],
				"A",
			),
			log(
				[
					...starters("a", "b", "c", "d", "f"),
					goal("US", "a"),
					goal("US", "f"),
					ev({ type: "YELLOW", team: "US", athleteId: "b" }),
				],
				"B",
			),
		]);
		const byId = Object.fromEntries(players.map((p) => [p.athleteId, p]));
		expect(byId.a).toMatchObject({ games: 2, goals: 2, seconds: 6000 });
		expect(byId.f).toMatchObject({ games: 2, goals: 1 });
		expect(byId.f?.seconds).toBe(900 + 1500 + 1500 + 1500 - 0);
		expect(byId.b?.yellows).toBe(1);
		expect(players[0]?.seconds).toBeGreaterThanOrEqual(players.at(-1)?.seconds ?? 0);
	});

	it("is empty with no games", () => {
		const { totals, players } = seasonOf([]);
		expect(totals.games).toBe(0);
		expect(players).toEqual([]);
	});
});

describe("percent", () => {
	it("rounds and gives nothing for a zero denominator", () => {
		expect(percent(2, 3)).toBe(67);
		expect(percent(0, 0)).toBeNull();
	});
});

describe("video time", () => {
	it("adds the kickoff offset and the first half's length for the second half", () => {
		expect(videoSecond(1, 125, 1500, 95)).toBe(220);
		expect(videoSecond(2, 60, 1500, 95)).toBe(1655);
	});

	it("writes a time with hours only when needed", () => {
		expect(formatVideoTime(95)).toBe("1:35");
		expect(formatVideoTime(5)).toBe("0:05");
		expect(formatVideoTime(3725)).toBe("1:02:05");
	});

	it("reads minutes and seconds, or just seconds", () => {
		expect(parseVideoTime("1:35")).toBe(95);
		expect(parseVideoTime("95")).toBe(95);
		expect(parseVideoTime("1:02:05")).toBe(3725);
		expect(parseVideoTime("")).toBeNull();
		expect(parseVideoTime("a:b")).toBeNull();
		expect(parseVideoTime("-3")).toBeNull();
		expect(parseVideoTime("1:2:3:4")).toBeNull();
	});
});
