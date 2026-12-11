import { describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { SeasonPlan } from "@/api/coachPlan";
import { holiday, training } from "../components/calendarFixtures";
import {
	blockOn,
	dayEntries,
	eventsAround,
	mainKind,
	periodMonths,
	periodOf,
	sessionEvent,
	yearRow,
} from "./seasonPlan";

const game = (
	overrides: Partial<NonNullable<TeamEvent["game"]>> = {},
	timeTbd = false,
): TeamEvent =>
	({
		...training("g1", "2026-10-24", 0),
		type: "GAME",
		utNumber: null,
		startsAt: "2026-10-24T16:00:00Z",
		timeTbd,
		game: {
			homeAway: "HOME",
			opponent: "Cr Candoso",
			official: true,
			round: "4",
			result: { goalsFor: null, goalsAgainst: null },
			...overrides,
		},
	}) as TeamEvent;

const plan: SeasonPlan = {
	competitiveStart: "2026-10-03",
	competitiveEnd: "2027-05-29",
	objectives: null,
	questions: null,
	blocks: [
		{
			id: "b1",
			name: "Contenção",
			startsOn: "2026-09-07",
			endsOn: "2026-10-04",
			principles: [],
			objectives: [],
		},
	],
};

const event = (type: TeamEvent["type"]) => ({ type }) as TeamEvent;

describe("seasonPlan", () => {
	it("lines months up by weekday", () => {
		// September 2026 starts on a Tuesday.
		const row = yearRow("2026-09");
		expect(row).toHaveLength(37);
		expect(row[0]).toBeNull();
		expect(row[1]).toBe("2026-09-01");
		expect(row.filter(Boolean)).toHaveLength(30);
	});

	it("shows a game over the training on the same day", () => {
		expect(mainKind([event("TRAINING"), event("GAME")])).toBe("GAME");
		expect(mainKind([])).toBeNull();
	});

	it("finds the block of a day", () => {
		expect(blockOn(plan.blocks, "2026-10-04")?.name).toBe("Contenção");
		expect(blockOn(plan.blocks, "2026-10-05")).toBeNull();
	});

	it("divides the year around the competitive dates", () => {
		expect(periodOf(plan, "2026-09-10")).toBe("PRE_COMPETITIVE");
		expect(periodOf(plan, "2026-12-10")).toBe("COMPETITIVE");
		expect(periodOf(plan, "2027-06-10")).toBe("OFF_SEASON");
		expect(periodOf({ ...plan, competitiveEnd: null }, "2026-12-10")).toBeNull();
	});

	it("counts the months of each period", () => {
		expect(periodMonths(plan, ["2026-09", "2026-10", "2027-05", "2027-06"])).toEqual([
			{ period: "PRE_COMPETITIVE", months: 1 },
			{ period: "COMPETITIVE", months: 2 },
			{ period: "OFF_SEASON", months: 1 },
		]);
	});

	describe("dayEntries", () => {
		it("says a training's UT number", () => {
			expect(dayEntries("2026-10-06", [training("t", "2026-10-06", 12)], [])).toMatchObject([
				{ kind: "TRAINING", lines: ["UT 12"] },
			]);
		});

		it("says a game's round, opponent with home or away, and time", () => {
			expect(dayEntries("2026-10-24", [game()], [])[0]?.lines).toEqual([
				"4ª J.",
				"vs Cr Candoso",
				"17:00",
			]);
			expect(
				dayEntries("2026-10-24", [game({ homeAway: "AWAY", round: null, official: false })], [])[0]
					?.lines,
			).toEqual(["Amigável", "@ Cr Candoso", "17:00"]);
			expect(
				dayEntries(
					"2026-10-24",
					[game({ result: { goalsFor: 4, goalsAgainst: 2 } as never })],
					[],
				)[0]?.lines.at(-1),
			).toBe("4-2");
			expect(dayEntries("2026-10-24", [game({}, true)], [])[0]?.lines.at(-1)).toBe(
				"Hora a definir",
			);
		});

		it("names other events by their title, or their kind, with the time", () => {
			const meeting = {
				...training("m", "2026-10-07", 0),
				type: "MEETING_PARENTS",
				utNumber: null,
			} as TeamEvent;
			expect(dayEntries("2026-10-07", [meeting], [])[0]?.lines).toEqual(["Reunião pais", "18:00"]);
			const dinner = { ...meeting, type: "OTHER", title: "Jantar de Natal" } as TeamEvent;
			expect(dayEntries("2026-10-07", [dinner], [])[0]?.lines[0]).toBe("Jantar de Natal");
		});

		it("puts a holiday or a pause first, then the events in the order they happen", () => {
			const late = training("late", "2026-10-05", 2, { startsAt: "2026-10-05T19:00:00Z" });
			const early = training("early", "2026-10-05", 1);
			const entries = dayEntries("2026-10-05", [late, early], [holiday]);
			expect(entries.map((e) => e.kind)).toEqual(["HOLIDAY", "TRAINING", "TRAINING"]);
			expect(entries[0]).toMatchObject({ lines: ["Feriado"], label: "Implantação da República" });
			expect(entries[1]?.lines).toEqual(["UT 1"]);
			const pause = { ...holiday, kind: "TEAM" as const, name: "Pausa letiva" };
			expect(dayEntries("2026-10-05", [], [pause])).toMatchObject([
				{ kind: "PAUSE", lines: ["Pausa letiva"] },
			]);
		});
	});

	it("lets a day's training hold its session, whatever else is on", () => {
		const t = event("TRAINING");
		expect(sessionEvent([event("GAME_ANALYSIS"), t, event("MEETING_PARENTS")])).toBe(t);
		const analysis = event("GAME_ANALYSIS");
		expect(sessionEvent([event("OTHER"), analysis])).toBe(analysis);
		expect(sessionEvent([])).toBeUndefined();
	});
});

describe("eventsAround", () => {
	const at = (id: string, time: string) =>
		({ id, type: "OTHER", startsAt: `2026-11-03T${time}:00Z` }) as TeamEvent;
	it("splits a day's other events by the time of its main one, in time order", () => {
		const main = at("m", "19:00");
		const late = at("l", "21:00");
		const early = at("e", "17:00");
		const earlier = at("x", "09:00");
		expect(eventsAround([late, main, early, earlier], main)).toEqual({
			before: [earlier, early],
			after: [late],
		});
		expect(eventsAround([late, early], undefined)).toEqual({ before: [], after: [early, late] });
	});
});
