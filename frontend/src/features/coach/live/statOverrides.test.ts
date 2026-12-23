import { describe, expect, it } from "vitest";
import type { LiveEvent } from "./liveGame";
import { statsOf } from "./liveStats";
import { recordedValue, timeoutCount, withOverrides } from "./statOverrides";

const line = (type: LiveEvent["type"], team: "US" | "THEM", outcome: string | null = null) =>
	({
		id: crypto.randomUUID(),
		half: 1,
		second: 10,
		seq: 1,
		team,
		type,
		outcome,
		athleteId: null,
		athleteInId: null,
		details: null,
		recordedAt: "2026-12-20T15:00:00Z",
	}) as LiveEvent;

describe("withOverrides", () => {
	const stats = statsOf([
		line("SHOT", "US", "ENQUADRADO"),
		line("SHOT", "US", "FORA"),
		line("GOAL", "US", "JOGADA"),
		line("FOUL", "THEM"),
	]);

	it("lays corrections over the recorded totals and works the percentages out again", () => {
		const fixed = withOverrides(stats, { "US.SHOTS": 10, "US.ON_TARGET": 5, "THEM.FOULS": 4 });
		expect(fixed.us.shots).toBe(10);
		expect(fixed.us.onTargetPct).toBe(50);
		expect(fixed.us.conversionPct).toBe(10);
		expect(fixed.them.fouls).toBe(4);
		expect(fixed.us.goals).toBe(stats.us.goals);
	});

	it("leaves a total with no correction as recorded", () => {
		expect(withOverrides(stats, {}).us.shots).toBe(recordedValue(stats.us, "SHOTS"));
		expect(timeoutCount(stats.us, "US", { "US.TIMEOUTS": 1 })).toBe(1);
		expect(timeoutCount(stats.us, "US")).toBe(0);
	});
});
