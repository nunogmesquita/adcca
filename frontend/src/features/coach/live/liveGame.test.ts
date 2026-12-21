import { describe, expect, it } from "vitest";
import { ev, starters, T0 } from "./liveFixtures";
import {
	activePenalties,
	clockOf,
	courtOf,
	currentTimeout,
	formatClock,
	foulLevel,
	foulsIn,
	gameTime,
	gkAdvancedActive,
	goalkeeperOf,
	goalsToComplete,
	noWallWarning,
	scoreOf,
	secondsAt,
	sortEvents,
	stintSeconds,
	tacticOf,
	timeoutSecondsLeft,
	timeoutUsed,
	withTimeoutPause,
} from "./liveGame";

describe("the clock", () => {
	it("has not started with an empty log", () => {
		expect(clockOf([])).toMatchObject({ phase: "not_started", half: 1, anchorSecond: 0 });
	});

	it("counts from kickoff using the wall clock, so a reload loses nothing", () => {
		const clock = clockOf([ev({ type: "KICKOFF", recordedAt: "2026-10-17T09:00:00Z" })]);
		expect(clock.phase).toBe("running");
		expect(secondsAt(clock, T0)).toBe(0);
		expect(secondsAt(clock, T0 + 125_000)).toBe(125);
	});

	it("freezes on pause and carries on from the paused second when resumed", () => {
		const log = [
			ev({ type: "KICKOFF", recordedAt: "2026-10-17T09:00:00Z" }),
			ev({ type: "PAUSE", second: 90, recordedAt: "2026-10-17T09:01:30Z" }),
		];
		const paused = clockOf(log);
		expect(paused.phase).toBe("paused");
		expect(secondsAt(paused, T0 + 999_000)).toBe(90);

		const resumed = clockOf([
			...log,
			ev({ type: "RESUME", second: 90, recordedAt: "2026-10-17T09:05:00Z" }),
		]);
		expect(secondsAt(resumed, T0 + 5 * 60_000 + 30_000)).toBe(120);
	});

	it("goes to half time, then runs the second half from zero", () => {
		const log = [
			ev({ type: "KICKOFF" }),
			ev({ type: "END_HALF", second: 1500, recordedAt: "2026-10-17T09:25:00Z" }),
		];
		expect(clockOf(log)).toMatchObject({ phase: "half_time", half: 1, anchorSecond: 1500 });
		const second = clockOf([
			...log,
			ev({ type: "KICKOFF", half: 2, second: 0, recordedAt: "2026-10-17T09:40:00Z" }),
		]);
		expect(second).toMatchObject({ phase: "running", half: 2 });
		expect(secondsAt(second, T0 + 40 * 60_000 + 61_000)).toBe(61);
	});

	it("is finished after the final whistle", () => {
		const log = [ev({ type: "KICKOFF" }), ev({ type: "FINISH", half: 2, second: 1490 })];
		expect(clockOf(log)).toMatchObject({ phase: "finished", half: 2 });
	});

	it("never counts backwards when the device clock is behind", () => {
		const clock = clockOf([ev({ type: "KICKOFF", recordedAt: "2026-10-17T09:00:10Z" })]);
		expect(secondsAt(clock, T0)).toBe(0);
	});

	it("writes the clock as mm:ss", () => {
		expect(formatClock(0)).toBe("00:00");
		expect(formatClock(65)).toBe("01:05");
		expect(formatClock(1500)).toBe("25:00");
	});

	it("puts the log in the order things happened", () => {
		const a = ev({ type: "GOAL", half: 2, second: 5, seq: 9 });
		const b = ev({ type: "GOAL", half: 1, second: 500, seq: 2 });
		const c = ev({ type: "GOAL", half: 1, second: 500, seq: 1 });
		const d = ev({ type: "GOAL", half: 1, second: 20, seq: 3 });
		expect(sortEvents([a, b, c, d]).map((e) => e.id)).toEqual([d.id, c.id, b.id, a.id]);
	});

	it("leaves the half-time break out of game time", () => {
		expect(gameTime(1, 600, 1500)).toBe(600);
		expect(gameTime(2, 60, 1500)).toBe(1560);
	});
});

describe("score, fouls and timeouts", () => {
	const goal = (team: "US" | "THEM", half: 1 | 2 = 1, outcome = "JOGADA") =>
		ev({ type: "GOAL", team, half, outcome });

	it("counts goals for the team they count for, own goals included", () => {
		const log = [goal("US"), goal("US", 2), goal("THEM"), goal("US", 1, "AUTOGOLO")];
		expect(scoreOf(log)).toEqual({ us: 3, them: 1 });
		expect(scoreOf(log, 1)).toEqual({ us: 2, them: 1 });
		expect(scoreOf(log, 2)).toEqual({ us: 1, them: 0 });
	});

	it("counts fouls per half and team, and warns from the fifth", () => {
		const foul = (team: "US" | "THEM", half: 1 | 2) => ev({ type: "FOUL", team, half });
		const log = [...Array.from({ length: 4 }, () => foul("US", 1)), foul("THEM", 1)];
		expect(foulsIn(log, 1, "US")).toBe(4);
		expect(noWallWarning(log, 1, "US")).toBe(false);
		const fifth = [...log, foul("US", 1)];
		expect(noWallWarning(fifth, 1, "US")).toBe(true);
		expect(noWallWarning(fifth, 1, "THEM")).toBe(false);
	});

	it("rates the fouls of a half: fine to three, a warning at four, the limit from five", () => {
		expect([0, 3, 4, 5, 7].map(foulLevel)).toEqual(["ok", "ok", "warning", "limit", "limit"]);
	});

	it("starts the foul count again in the second half", () => {
		const log = Array.from({ length: 5 }, () => ev({ type: "FOUL", team: "US", half: 1 }));
		expect(noWallWarning(log, 2, "US")).toBe(false);
		expect(foulsIn(log, 2, "US")).toBe(0);
	});

	it("stops a running clock for a timeout, on the same second, and leaves a stopped one alone", () => {
		const pause = { type: "PAUSE" as const };
		const timeout = { type: "TIMEOUT" as const, team: "THEM" as const };
		expect(withTimeoutPause([timeout], "running", pause)).toEqual([timeout, pause]);
		expect(withTimeoutPause([timeout], "paused", pause)).toEqual([timeout]);
		expect(withTimeoutPause([{ type: "FOUL" as const }], "running", pause)).toEqual([
			{ type: "FOUL" },
		]);
	});

	it("keeps the timeout on screen while the clock is stopped for it, until play resumes", () => {
		const kickoff = ev({ type: "KICKOFF", recordedAt: "2026-10-17T09:00:00Z" });
		const timeout = ev({
			type: "TIMEOUT",
			team: "US",
			second: 300,
			recordedAt: "2026-10-17T09:05:00Z",
		});
		const pause = ev({ type: "PAUSE", second: 300, recordedAt: "2026-10-17T09:05:00Z" });
		const paused = [kickoff, timeout, pause];
		expect(currentTimeout(paused, clockOf(paused))?.id).toBe(timeout.id);
		const resumed = [...paused, ev({ type: "RESUME", second: 300 })];
		expect(currentTimeout(resumed, clockOf(resumed))).toBeNull();
		const plainPause = [kickoff, ev({ type: "PAUSE", second: 100 })];
		expect(currentTimeout(plainPause, clockOf(plainPause))).toBeNull();
	});

	it("counts the timeout's minute down by the wall clock, stopping at zero", () => {
		const timeout = ev({ type: "TIMEOUT", team: "US", recordedAt: "2026-10-17T09:00:00Z" });
		expect(timeoutSecondsLeft(timeout, T0 + 13_400)).toBe(47);
		expect(timeoutSecondsLeft(timeout, T0 + 90_000)).toBe(0);
	});

	it("allows one timeout per team per half", () => {
		const log = [ev({ type: "TIMEOUT", team: "US", half: 1 })];
		expect(timeoutUsed(log, 1, "US")).toBe(true);
		expect(timeoutUsed(log, 1, "THEM")).toBe(false);
		expect(timeoutUsed(log, 2, "US")).toBe(false);
	});
});

describe("who is on court", () => {
	const called = ["a", "b", "c", "d", "e", "f", "g", "h"];

	it("starts with the starters, the rest on the bench", () => {
		const court = courtOf(starters("a", "b", "c", "d", "e"), called, 25, 0);
		expect(court.onCourt).toEqual(["a", "b", "c", "d", "e"]);
		expect(court.bench).toEqual(["f", "g", "h"]);
	});

	it("applies several substitutions made at once", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "SUBSTITUTION", second: 300, seq: 20, athleteId: "a", athleteInId: "f" }),
			ev({ type: "SUBSTITUTION", second: 300, seq: 21, athleteId: "b", athleteInId: "g" }),
		];
		const court = courtOf(log, called, 25, 300);
		expect(court.onCourt.sort()).toEqual(["c", "d", "e", "f", "g"]);
		expect(court.bench.sort()).toEqual(["a", "b", "h"]);
	});

	it("tags a hurt player until a substitution brings them back on", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "INJURY", athleteId: "c", second: 100 }),
			ev({ type: "SUBSTITUTION", athleteId: "c", athleteInId: "f", second: 110 }),
		];
		const hurt = courtOf(log, called, 25, 110);
		expect(hurt.injured).toEqual(["c"]);
		expect(hurt.bench).toContain("c");
		const back = courtOf(
			[...log, ev({ type: "SUBSTITUTION", athleteId: "f", athleteInId: "c", second: 400 })],
			called,
			25,
			400,
		);
		expect(back.injured).toEqual([]);
	});

	it("takes a sent-off player of ours off court and never offers him again", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "RED", team: "US", athleteId: "c", second: 100 }),
		];
		const court = courtOf(log, called, 25, 100);
		expect(court.onCourt).toEqual(["a", "b", "d", "e"]);
		expect(court.sentOff).toEqual(["c"]);
		expect(court.bench).not.toContain("c");
	});

	it("sends a player off on his second yellow, not the first", () => {
		const yellow = (second: number) => ev({ type: "YELLOW", team: "US", athleteId: "a", second });
		const first = courtOf([...starters("a", "b", "c", "d", "e"), yellow(50)], called, 25, 50);
		expect(first.onCourt).toContain("a");
		expect(first.yellowsByAthlete.a).toBe(1);
		const second = courtOf(
			[...starters("a", "b", "c", "d", "e"), yellow(50), yellow(400)],
			called,
			25,
			400,
		);
		expect(second.onCourt).not.toContain("a");
		expect(second.sentOff).toEqual(["a"]);
		expect(second.penalties).toHaveLength(1);
	});

	it("plays short for two minutes after a red card", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "RED", team: "US", athleteId: "c", second: 100 }),
		];
		const during = courtOf(log, called, 25, 160);
		expect(activePenalties(during, 160)).toEqual([{ team: "US", secondsLeft: 60 }]);
		expect(during.pendingReturns).toBe(0);
		const after = courtOf(log, called, 25, 220);
		expect(activePenalties(after, 220)).toEqual([]);
		expect(after.penalties[0]).toMatchObject({ endedBy: "time", endedAt: 220 });
		expect(after.pendingReturns).toBe(1);
	});

	it("ends our penalty when the opponent scores, and the opponent's when we score", () => {
		const base = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "RED", team: "US", athleteId: "c", second: 100 }),
		];
		const theirGoal = courtOf(
			[...base, ev({ type: "GOAL", team: "THEM", second: 130, outcome: "JOGADA" })],
			called,
			25,
			135,
		);
		expect(theirGoal.penalties[0]).toMatchObject({ endedBy: "goal", endedAt: 130 });
		expect(theirGoal.pendingReturns).toBe(1);
		// Our own goal does not end our own penalty.
		const ourGoal = courtOf(
			[...base, ev({ type: "GOAL", team: "US", second: 130, outcome: "JOGADA" })],
			called,
			25,
			135,
		);
		expect(ourGoal.penalties[0]?.endedBy).toBeNull();

		const theirRed = courtOf(
			[
				ev({ type: "RED", team: "THEM", second: 200 }),
				ev({ type: "GOAL", team: "US", second: 230, outcome: "JOGADA" }),
			],
			[],
			25,
			240,
		);
		expect(theirRed.penalties[0]).toMatchObject({ team: "THEM", endedBy: "goal" });
	});

	it("ends only the oldest penalty when two are being served", () => {
		const log = [
			ev({ type: "RED", team: "THEM", second: 100 }),
			ev({ type: "RED", team: "THEM", second: 110 }),
			ev({ type: "GOAL", team: "US", second: 130, outcome: "JOGADA" }),
		];
		const court = courtOf(log, [], 25, 135);
		expect(court.penalties.map((p) => p.endedBy)).toEqual(["goal", null]);
	});

	it("puts the player back on when the coach chooses who returns", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "RED", team: "US", athleteId: "c", second: 100 }),
			ev({ type: "GOAL", team: "THEM", second: 130, outcome: "JOGADA" }),
			ev({ type: "RETURN", second: 131, athleteId: "f" }),
		];
		const court = courtOf(log, called, 25, 140);
		expect(court.pendingReturns).toBe(0);
		expect(court.onCourt.sort()).toEqual(["a", "b", "d", "e", "f"]);
	});

	it("carries a penalty across half time without counting the break", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "END_HALF", half: 1, second: 1500 }),
			ev({ type: "RED", team: "US", athleteId: "c", half: 1, second: 1440 }),
		];
		// 60 s were served in the first half; 60 s into the second the penalty is over.
		const early = courtOf(log, called, 25, gameTime(2, 30, 1500));
		expect(activePenalties(early, gameTime(2, 30, 1500))).toEqual([
			{ team: "US", secondsLeft: 30 },
		]);
		const late = courtOf(log, called, 25, gameTime(2, 70, 1500));
		expect(late.penalties[0]?.endedBy).toBe("time");
	});

	it("keeps the players on court from the first half into the second", () => {
		const log = [
			...starters("a", "b", "c", "d", "e"),
			ev({ type: "SUBSTITUTION", half: 1, second: 600, athleteId: "a", athleteInId: "f" }),
			ev({ type: "END_HALF", half: 1, second: 1500 }),
		];
		expect(courtOf(log, called, 25, 1500).onCourt.sort()).toEqual(["b", "c", "d", "e", "f"]);
	});
});

describe("goalkeeper advanced (5x4)", () => {
	it("is on from its start until its end, per team", () => {
		const start = ev({ type: "GK_ADVANCED_START", team: "US", second: 600 });
		expect(gkAdvancedActive([start], "US")).toBe(true);
		expect(gkAdvancedActive([start], "THEM")).toBe(false);
		expect(
			gkAdvancedActive([start, ev({ type: "GK_ADVANCED_END", team: "US", second: 660 })], "US"),
		).toBe(false);
	});
});

describe("goalkeeper, stints and tactic", () => {
	const line = (over: Partial<LiveEvent>): LiveEvent => ({
		id: crypto.randomUUID(),
		half: 1,
		second: 0,
		seq: 0,
		team: null,
		type: "STARTER",
		outcome: null,
		athleteId: null,
		athleteInId: null,
		recordedAt: "2026-10-17T09:00:00Z",
		...over,
	});
	const lineup = [
		line({ athleteId: "a", details: { goalkeeper: true } }),
		line({ athleteId: "b" }),
	];
	const sub = line({
		type: "SUBSTITUTION",
		second: 60,
		athleteId: "b",
		athleteInId: "c",
	});

	it("follows the goalkeeper through a substitution", () => {
		expect(goalkeeperOf(lineup)).toBe("a");
		const change = line({
			type: "SUBSTITUTION",
			second: 90,
			athleteId: "a",
			athleteInId: "d",
			details: { goalkeeper: true },
		});
		expect(goalkeeperOf([...lineup, change])).toBe("d");
	});

	it("gives a substitute the place of who came off", () => {
		const court = courtOf([...lineup, sub], ["a", "b", "c"], 25, 100);
		expect(court.onCourt).toEqual(["a", "c"]);
	});

	it("times each stint from when the player last came on", () => {
		expect(stintSeconds([...lineup, sub], 25, 100)).toEqual({ a: 100, c: 40 });
	});

	it("takes the tactic from the last switch, else the team's first", () => {
		const list = ["GR+3x1", "GR+4x0"];
		expect(tacticOf([], list)).toBe("GR+3x1");
		const change = line({ type: "TACTIC", details: { tactic: "GR+4x0" } });
		expect(tacticOf([change], list)).toBe("GR+4x0");
	});

	it("lists goals still to complete", () => {
		const ours = line({ type: "GOAL", team: "US", outcome: "JOGADA" });
		const done = line({ type: "GOAL", team: "US", outcome: "JOGADA", athleteId: "a" });
		const own = line({ type: "GOAL", team: "US", outcome: "AUTOGOLO" });
		const theirs = line({ type: "GOAL", team: "THEM" });
		expect(goalsToComplete([ours, done, own, theirs])).toEqual([ours, theirs]);
	});
});
