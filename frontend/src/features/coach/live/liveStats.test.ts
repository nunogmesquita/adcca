import { describe, expect, it } from "vitest";
import { ev, starters } from "./liveFixtures";
import { intervalCounts, playersOf, secondsInGoal, statsOf } from "./liveStats";

const goal = (
	team: "US" | "THEM",
	outcome = "JOGADA",
	half: 1 | 2 = 1,
	second = 60,
	athleteId: string | null = null,
) => ev({ type: "GOAL", team, outcome, half, second, athleteId });
const shot = (team: "US" | "THEM", outcome: string, half: 1 | 2 = 1, second = 60) =>
	ev({ type: "SHOT", team, outcome, half, second });

describe("statsOf", () => {
	it("counts shots as shots plus goals, and on target as on-target shots plus goals", () => {
		const stats = statsOf([
			goal("US"),
			goal("US"),
			shot("US", "ENQUADRADO"),
			shot("US", "FORA"),
			shot("US", "FORA"),
			goal("THEM"),
		]);
		expect(stats.us).toMatchObject({ goals: 2, shots: 5, onTarget: 3 });
		expect(stats.them).toMatchObject({ goals: 1, shots: 1, onTarget: 1 });
	});

	it("gives the three efficiency percentages, or nothing without shots", () => {
		const stats = statsOf([
			goal("US"),
			shot("US", "ENQUADRADO"),
			shot("US", "FORA"),
			shot("US", "FORA"),
		]);
		// 4 shots, 2 on target, 1 goal.
		expect(stats.us).toMatchObject({ onTargetPct: 50, conversionPct: 25 });
		expect(stats.them).toMatchObject({
			onTargetPct: null,
			conversionPct: null,
		});
	});

	it("counts corners, fouls, cards, goalkeeper throws and transitions per team", () => {
		const stats = statsOf([
			ev({ type: "CORNER", team: "US", outcome: "DIREITO" }),
			ev({ type: "FOUL", team: "US" }),
			ev({ type: "FOUL", team: "THEM" }),
			ev({ type: "FOUL", team: "THEM" }),
			ev({ type: "YELLOW", team: "THEM" }),
			ev({ type: "RED", team: "US", athleteId: "a" }),
			ev({ type: "GK_THROW", team: "US" }),
			ev({ type: "TRANSITION", team: "US", outcome: "2X1" }),
		]);
		expect(stats.us).toMatchObject({ corners: 1, fouls: 1, reds: 1, gkThrows: 1, transitions: 1 });
		expect(stats.them).toMatchObject({ fouls: 2, yellows: 1, reds: 0 });
	});

	it("breaks goals and transitions down by type", () => {
		const stats = statsOf([
			goal("US", "JOGADA"),
			goal("US", "JOGADA"),
			goal("US", "BOLA_PARADA"),
			goal("THEM", "PENALTI"),
			ev({ type: "TRANSITION", team: "US", outcome: "2X1" }),
			ev({ type: "TRANSITION", team: "US", outcome: "2X1" }),
			ev({ type: "TRANSITION", team: "THEM", outcome: "3X2" }),
		]);
		expect(stats.us.goalTypes).toEqual({ JOGADA: 2, BOLA_PARADA: 1 });
		expect(stats.them.goalTypes).toEqual({ PENALTI: 1 });
		expect(stats.us.transitionTypes).toEqual({ "2X1": 2 });
		expect(stats.them.transitionTypes).toEqual({ "3X2": 1 });
	});

	it("splits goals, shots, corners and fouls by half", () => {
		const stats = statsOf([
			goal("US", "JOGADA", 1),
			goal("US", "JOGADA", 2),
			goal("THEM", "JOGADA", 2),
			ev({ type: "FOUL", team: "US", half: 2 }),
		]);
		expect(stats.byHalf[1].us).toMatchObject({ goals: 1, shots: 1 });
		expect(stats.byHalf[2].us).toMatchObject({ goals: 1, fouls: 1 });
		expect(stats.byHalf[2].them.goals).toBe(1);
	});

	it("remembers where each timeout was taken", () => {
		const stats = statsOf([
			ev({ type: "TIMEOUT", team: "US", half: 1, second: 725 }),
			ev({ type: "TIMEOUT", team: "US", half: 2, second: 60 }),
		]);
		expect(stats.us.timeouts).toEqual([
			{ half: 1, minute: 12 },
			{ half: 2, minute: 1 },
		]);
	});

	it("adds up the time played with an advanced goalkeeper", () => {
		const stats = statsOf([
			ev({ type: "GK_ADVANCED_START", team: "US", half: 1, second: 600 }),
			ev({ type: "GK_ADVANCED_END", team: "US", half: 1, second: 660 }),
			ev({ type: "GK_ADVANCED_START", team: "US", half: 2, second: 100 }),
			ev({ type: "GK_ADVANCED_END", team: "US", half: 2, second: 130 }),
		]);
		expect(stats.us.gkAdvancedSeconds).toBe(90);
	});

	it("ignores clock and lineup lines", () => {
		const stats = statsOf([ev({ type: "KICKOFF" }), ...starters("a", "b")]);
		expect(stats.us.shots).toBe(0);
	});
});

describe("intervalCounts", () => {
	it("counts events per five-minute slice of a half", () => {
		const log = [
			goal("US", "JOGADA", 1, 10),
			goal("US", "JOGADA", 1, 299),
			goal("US", "JOGADA", 1, 300),
			goal("US", "JOGADA", 2, 1499),
			goal("THEM", "JOGADA", 1, 10),
		];
		expect(intervalCounts(log, "GOAL", "US", 1, 25)).toEqual([2, 1, 0, 0, 0]);
		expect(intervalCounts(log, "GOAL", "US", 2, 25)).toEqual([0, 0, 0, 0, 1]);
		expect(intervalCounts(log, "GOAL", "THEM", 1, 25)).toEqual([1, 0, 0, 0, 0]);
	});

	it("has a slice per five minutes of the half, rounding up", () => {
		expect(intervalCounts([], "FOUL", "US", 1, 20)).toHaveLength(4);
		expect(intervalCounts([], "FOUL", "US", 1, 22)).toHaveLength(5);
	});
});

describe("playersOf", () => {
	const end = (half: 1 | 2, second: number) => ev({ type: "END_HALF", half, second });

	it("credits each player with the time between going on and off, per half", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "SUBSTITUTION", half: 1, second: 600, athleteId: "a", athleteInId: "f" }),
			end(1, 1500),
			ev({ type: "SUBSTITUTION", half: 2, second: 300, athleteId: "b", athleteInId: "a" }),
			end(2, 1500),
		];
		const lines = Object.fromEntries(
			playersOf(log, 25, { 1: null, 2: null }).map((l) => [l.athleteId, l]),
		);
		expect(lines.a).toMatchObject({ secondsH1: 600, secondsH2: 1200, secondsTotal: 1800 });
		expect(lines.b).toMatchObject({ secondsH1: 1500, secondsH2: 300 });
		expect(lines.f).toMatchObject({ secondsH1: 900, secondsH2: 1500 });
		expect(lines.c!.secondsTotal).toBe(3000);
	});

	it("stops the clock for a player who is sent off", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "RED", team: "US", athleteId: "c", half: 1, second: 400 }),
			end(1, 1500),
			end(2, 1500),
		];
		const lines = Object.fromEntries(
			playersOf(log, 25, { 1: null, 2: null }).map((l) => [l.athleteId, l]),
		);
		expect(lines.c).toMatchObject({ secondsH1: 400, secondsH2: 0, reds: 1 });
		expect(lines.a!.secondsTotal).toBe(3000);
	});

	it("stops a player on his second yellow, even when the first was in the other half", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "YELLOW", team: "US", athleteId: "c", half: 1, second: 400 }),
			end(1, 1500),
			ev({ type: "YELLOW", team: "US", athleteId: "c", half: 2, second: 200 }),
			end(2, 1500),
		];
		const c = playersOf(log, 25, { 1: null, 2: null }).find((l) => l.athleteId === "c");
		expect(c).toMatchObject({ yellows: 2, secondsH1: 1500, secondsH2: 200 });
	});

	it("gives a returning player time from the moment he comes back", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "RED", team: "US", athleteId: "c", half: 1, second: 100 }),
			ev({ type: "RETURN", half: 1, second: 220, athleteId: "f" }),
			end(1, 1500),
			end(2, 1500),
		];
		const f = playersOf(log, 25, { 1: null, 2: null }).find((l) => l.athleteId === "f");
		expect(f).toMatchObject({ secondsH1: 1280, secondsH2: 1500 });
	});

	it("uses the running clock for a half that has not finished", () => {
		const log = [...starters("a", "b", "c", "d", "e")];
		const a = playersOf(log, 25, { 1: 480, 2: null }).find((l) => l.athleteId === "a");
		expect(a?.secondsH1).toBe(480);
	});

	it("counts goals, fouls and cards of our players only, and not own goals", () => {
		const log = [
			goal("US", "JOGADA", 1, 50, "a"),
			goal("US", "JOGADA", 1, 90, "a"),
			ev({ type: "FOUL", team: "US", athleteId: "a" }),
			ev({ type: "YELLOW", team: "US", athleteId: "b" }),
			ev({ type: "FOUL", team: "THEM", athleteId: "x" }),
		];
		const lines = Object.fromEntries(
			playersOf(log, 25, { 1: null, 2: null }).map((l) => [l.athleteId, l]),
		);
		expect(lines.a).toMatchObject({ goals: 2, fouls: 1 });
		expect(lines.b!.yellows).toBe(1);
		expect(lines.x).toBeUndefined();
	});

	it("lists the player who played most first", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "SUBSTITUTION", half: 1, second: 100, athleteId: "a", athleteInId: "f" }),
			end(1, 1500),
			end(2, 1500),
		];
		const lines = playersOf(log, 25, { 1: null, 2: null });
		expect(lines.at(-1)?.athleteId).toBe("a");
	});
});

describe("secondsInGoal", () => {
	it("follows the goalkeeper through a change and into the second half", () => {
		const events = [
			ev({ type: "STARTER", athleteId: "a", details: { goalkeeper: true } }),
			ev({
				type: "SUBSTITUTION",
				second: 600,
				athleteId: "a",
				athleteInId: "b",
				details: { goalkeeper: true },
			}),
			ev({ type: "END_HALF", second: 1500 }),
			ev({ type: "KICKOFF", half: 2 }),
			ev({ type: "END_HALF", half: 2, second: 100 }),
		];
		expect(secondsInGoal(events, 25, { 1: null, 2: null })).toEqual({ a: 600, b: 1000 });
	});
});
