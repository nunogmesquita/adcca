import { describe, expect, it } from "vitest";
import type { LiveEvent, LiveEventType } from "./liveGame";
import { efficacy, failedPrinciples, goalsByOrigin, matchSplits, zoneCounts } from "./matchReport";

let n = 0;
const line = (type: LiveEventType, second: number, over: Partial<LiveEvent> = {}): LiveEvent => ({
	id: `l${n++}`,
	half: 1,
	second,
	seq: n,
	team: null,
	type,
	outcome: null,
	athleteId: null,
	athleteInId: null,
	recordedAt: "2026-10-17T09:00:00Z",
	...over,
});
const us = { team: "US" as const };
const them = { team: "THEM" as const };
const five = ["a", "b", "c", "d", "e"].map((athleteId) => line("STARTER", 0, { athleteId }));

describe("matchReport", () => {
	it("groups goals by the moment they came from", () => {
		const rows = goalsByOrigin([
			line("GOAL", 1, { ...us, outcome: "JOGADA" }),
			line("GOAL", 2, { ...us, outcome: "TRANSICAO" }),
			line("GOAL", 3, { ...them, outcome: "CONTRA_ATAQUE" }),
			line("GOAL", 4, us),
		]);
		expect(rows).toEqual([
			{ origin: "ORGANIZED", us: 1, them: 0 },
			{ origin: "COUNTER", us: 1, them: 1 },
			{ origin: "UNKNOWN", us: 1, them: 0 },
		]);
	});

	it("counts the princípios that failed", () => {
		const goal = line("GOAL", 1, { ...them, details: { principle: "D1" } });
		expect(failedPrinciples([goal, { ...goal, id: "x" }])).toEqual([{ code: "D1", count: 2 }]);
	});

	it("shows only the efficacy that was collected", () => {
		const rows = efficacy([
			line("GOAL", 1, us),
			line("SHOT", 2, { ...us, outcome: "FORA" }),
			line("SET_PIECE", 3, { ...us, outcome: "LIVRE", details: { success: true } }),
			line("SET_PIECE", 4, { ...us, outcome: "LIVRE", details: { success: false } }),
		]);
		expect(rows.map((r) => [r.key, r.done, r.of, r.percent])).toEqual([
			["SHOTS", 1, 2, 50],
			["SET_PIECES", 1, 2, 50],
		]);
	});

	it("counts saves against goals conceded", () => {
		const rows = efficacy([
			line("GK_ACTION", 1, { ...us, outcome: "DEFESA" }),
			line("GK_ACTION", 2, { ...us, outcome: "REPOSICAO_PE" }),
			line("GOAL", 3, them),
		]);
		expect(rows.find((r) => r.key === "SAVES")).toMatchObject({ done: 1, of: 2 });
	});

	it("maps recoveries by zone, and stays away when there are none", () => {
		expect(zoneCounts([], "RECOVERY")).toBeNull();
		const counts = zoneCounts([line("RECOVERY", 1, { ...us, details: { zone: 3 } })], "RECOVERY");
		expect(counts?.[2]).toBe(1);
	});

	it("follows each player's stints across a substitution", () => {
		const { rotation } = matchSplits(
			[
				...five,
				line("SUBSTITUTION", 60, { athleteId: "b", athleteInId: "f" }),
				line("GOAL", 90, us),
				line("FINISH", 120),
			],
			25,
			null,
		);
		expect(rotation.length).toBe(120);
		expect(rotation.stints.b).toEqual([{ from: 0, to: 60 }]);
		expect(rotation.stints.f).toEqual([{ from: 60, to: 120 }]);
		expect(rotation.goals).toEqual([{ at: 90, team: "US" }]);
	});

	it("splits time and goals by tactic and by score", () => {
		const splits = matchSplits(
			[
				...five,
				line("GOAL", 60, them),
				line("TACTIC", 100, { details: { tactic: "GR+4x0" } }),
				line("GOAL", 150, us),
				line("FINISH", 200),
			],
			25,
			"GR+3x1",
		);
		expect(splits.tactics).toEqual([
			{ key: "GR+3x1", seconds: 100, goalsFor: 0, goalsAgainst: 1 },
			{ key: "GR+4x0", seconds: 100, goalsFor: 1, goalsAgainst: 0 },
		]);
		expect(splits.scoreStates.map((r) => [r.key, r.seconds])).toEqual([
			["LEVEL", 110],
			["BEHIND", 90],
		]);
	});

	it("keeps the record of each five and of the 5x4", () => {
		const splits = matchSplits(
			[
				...five,
				line("GK_ADVANCED_START", 30, us),
				line("GOAL", 40, us),
				line("GK_ADVANCED_END", 50, us),
				line("FINISH", 60),
			],
			25,
			null,
		);
		expect(splits.lineups[0]).toMatchObject({ seconds: 60, goalsFor: 1 });
		expect(splits.fiveFour.US).toEqual({ seconds: 20, goalsFor: 1, goalsAgainst: 0 });
	});
});
