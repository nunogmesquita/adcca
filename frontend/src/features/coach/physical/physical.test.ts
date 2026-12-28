import { describe, expect, it } from "vitest";
import type { CoachTodo } from "@/api/coachPhysical";
import {
	averageText,
	cellKey,
	formatLoad,
	formatNumber,
	gridFromValues,
	groupMissingAttendance,
	parseResult,
	shortDate,
	todoHref,
	todoText,
	valuesFromGrid,
} from "./physical";

const todo = (over: Partial<CoachTodo>): CoachTodo => ({
	type: "ATTENDANCE_MISSING",
	teamId: "t1",
	teamName: "Iniciados A",
	eventId: "e1",
	athleteId: null,
	athleteName: null,
	date: "2026-10-13",
	detail: null,
	...over,
});

describe("physical helpers", () => {
	it("reads results with a comma or a point, and says when something is not a number", () => {
		expect(parseResult("31,5")).toBe(31.5);
		expect(parseResult(" 31.5 ")).toBe(31.5);
		expect(parseResult("12")).toBe(12);
		expect(parseResult("")).toBeNull();
		expect(parseResult("  ")).toBeNull();
		expect(parseResult("abc")).toBe("invalid");
		expect(parseResult("-3")).toBe("invalid");
		expect(parseResult("1,2,3")).toBe("invalid");
	});

	it("turns the grid into values, skipping empty cells and counting bad ones", () => {
		const grid = {
			[cellKey("a1", "m1")]: "31,5",
			[cellKey("a1", "m2")]: "",
			[cellKey("a2", "m1")]: "x",
			[cellKey("a2", "m2")]: "4",
		};
		expect(valuesFromGrid(grid)).toEqual({
			values: [
				{ athleteId: "a1", metricId: "m1", value: 31.5 },
				{ athleteId: "a2", metricId: "m2", value: 4 },
			],
			notApplicable: [],
			invalid: 1,
		});
	});

	it("keeps N/A apart from the results and out of the average", () => {
		const saved = gridFromValues(
			[{ athleteId: "a1", metricId: "m1", value: 30 }],
			[{ athleteId: "a2", metricId: "m1" }],
		);
		expect(saved["a2|m1"]).toBe("N/A");
		expect(valuesFromGrid({ ...saved, "a3|m1": "" })).toEqual({
			values: [{ athleteId: "a1", metricId: "m1", value: 30 }],
			notApplicable: [{ athleteId: "a2", metricId: "m1" }],
			invalid: 0,
		});
		expect(averageText(["30", "N/A", "", "33,5"])).toBe("31,75");
		expect(averageText(["N/A", ""])).toBe("");
	});

	it("shows saved values with a decimal comma", () => {
		expect(gridFromValues([{ athleteId: "a1", metricId: "m1", value: 31.5 }])).toEqual({
			"a1|m1": "31,5",
		});
	});

	it("formats numbers the Portuguese way", () => {
		expect(formatNumber(1.2345)).toBe("1,23");
		expect(formatLoad(1234.6)).toMatch(/1\s?235/);
		expect(shortDate("2026-10-13")).toBe("13/10");
	});

	it("words each to-do and says where it leads", () => {
		expect(todoText(todo({}))).toBe(
			"Falta registar as presenças do treino de 13/10/2026 (Iniciados A)",
		);
		expect(todoHref(todo({}))).toBe("/treinador/equipas/t1/presencas/e1");
		const injured = todo({ type: "INJURY_OPEN", athleteId: "a1", athleteName: "Ana" });
		expect(todoText(injured)).toBe("Ana (Iniciados A) está lesionado desde 13/10/2026");
		expect(todoHref(injured)).toBe("/treinador/atletas/a1");
		expect(todoHref(todo({ type: "PROFILE_INCOMPLETE" }))).toBeNull();
		expect(todoText(todo({ type: "EMD_DUE", detail: "2" }))).toBe(
			"Iniciados A: 2 atletas sem o exame médico-desportivo feito",
		);
		expect(todoText(todo({ type: "MODELO2_DUE", detail: "3" }))).toBe(
			"Iniciados A: 3 atletas sem o Modelo 2 entregue",
		);
		expect(todoHref(todo({ type: "EMD_DUE" }))).toBe("/treinador/equipas/t1/plantel");
	});

	it("folds a team's trainings without attendance into one line naming the latest", () => {
		const grouped = groupMissingAttendance([
			todo({ eventId: "e1", date: "2026-09-07" }),
			todo({ type: "PLAN_MISSING", eventId: null }),
			todo({ eventId: "e2", date: "2026-11-04" }),
			todo({ eventId: "e3", date: "2026-10-01" }),
			todo({ teamId: "t2", teamName: "Infantis B", eventId: "e4", date: "2026-11-02" }),
		]);

		expect(grouped.map((g) => [g.type, g.eventId, g.detail])).toEqual([
			["ATTENDANCE_MISSING", "e2", "3"],
			["PLAN_MISSING", null, null],
			["ATTENDANCE_MISSING", "e4", null],
		]);
		expect(todoText(grouped[0] as CoachTodo)).toBe(
			"Iniciados A: 3 treinos sem presenças registadas, o último a 04/11/2026",
		);
		expect(todoText(grouped[2] as CoachTodo)).toBe(
			"Falta registar as presenças do treino de 02/11/2026 (Infantis B)",
		);
	});
});
