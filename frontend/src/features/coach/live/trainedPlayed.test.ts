import { describe, expect, it } from "vitest";
import type { SeasonGameLog } from "@/api/coachGameExtras";
import { ev } from "./liveFixtures";
import { concededByMoment, concededTrend, observerGames } from "./trainedPlayed";

const log = (eventId: string, conceded: (string | null)[], extra: SeasonGameLog["events"] = []) =>
	({
		eventId,
		startsAt: "2026-11-07T11:00:00Z",
		opponent: "GD Vilar",
		halfMinutes: 25,
		events: [...conceded.map((outcome) => ev({ type: "GOAL", team: "THEM", outcome })), ...extra],
	}) as SeasonGameLog;

describe("trainedPlayed", () => {
	it("reads goals against by moment, leaving out those with no origin", () => {
		const rows = concededByMoment([log("a", ["JOGADA", "CONTRA_ATAQUE", "TRANSICAO", null])]);
		expect(rows[0]).toEqual({ moment: "ORGANIZACAO_DEFENSIVA", conceded: 1 });
		expect(rows[1]).toEqual({ moment: "TRANSICAO_ATAQUE_DEFESA", conceded: 2 });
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
