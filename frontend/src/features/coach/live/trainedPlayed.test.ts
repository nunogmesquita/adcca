import { describe, expect, it } from "vitest";
import type { TrainedMinutes } from "@/api/coachAnalysis";
import type { SeasonGameLog } from "@/api/coachGameExtras";
import { ev } from "./liveFixtures";
import {
	concededAgainstTrained,
	concededTrend,
	type MomentRow,
	momentToDiscuss,
	observerGames,
} from "./trainedPlayed";

const log = (eventId: string, conceded: (string | null)[], extra: SeasonGameLog["events"] = []) =>
	({
		eventId,
		startsAt: "2026-11-07T11:00:00Z",
		opponent: "GD Vilar",
		halfMinutes: 25,
		events: [...conceded.map((outcome) => ev({ type: "GOAL", team: "THEM", outcome })), ...extra],
	}) as SeasonGameLog;

const trained = { moments: { ORGANIZACAO_DEFENSIVA: 310 } } as unknown as TrainedMinutes;

describe("trainedPlayed", () => {
	it("reads goals against by moment, leaving out those with no origin", () => {
		const rows = concededAgainstTrained(
			[log("a", ["JOGADA", "CONTRA_ATAQUE", "TRANSICAO", null])],
			trained,
		);
		expect(rows[0]).toEqual({ moment: "ORGANIZACAO_DEFENSIVA", conceded: 1, minutes: 310 });
		expect(rows[1]).toEqual({ moment: "TRANSICAO_ATAQUE_DEFESA", conceded: 2, minutes: 0 });
	});

	it("asks about the moment with most goals for its training", () => {
		const row = (moment: MomentRow["moment"], conceded: number, minutes: number) => ({
			moment,
			conceded,
			minutes,
		});
		const rows = [row("ORGANIZACAO_DEFENSIVA", 5, 310), row("TRANSICAO_ATAQUE_DEFESA", 4, 80)];
		expect(momentToDiscuss(rows)?.moment).toBe("TRANSICAO_ATAQUE_DEFESA");
	});

	it("says nothing on one goal, or when training matches", () => {
		const row = { moment: "ESQUEMAS_TATICOS", conceded: 1, minutes: 0 } as MomentRow;
		expect(momentToDiscuss([row])).toBeNull();
		expect(momentToDiscuss([{ ...row, conceded: 3, minutes: 100 }])).toBeNull();
	});

	it("averages over the last four games", () => {
		const logs = ["a", "b", "c", "d", "e"].map((id, i) =>
			log(id, i === 0 ? ["JOGADA", "JOGADA", "JOGADA", "JOGADA"] : []),
		);
		const trend = concededTrend(logs).map((p) => p.average);
		expect(trend[0]).toBe(4);
		expect(trend[3]).toBe(1);
		expect(trend[4]).toBe(0);
	});

	it("counts the games with Observador lines", () => {
		expect(observerGames([log("a", []), log("b", [], [ev({ type: "RECOVERY" })])])).toBe(1);
	});
});
