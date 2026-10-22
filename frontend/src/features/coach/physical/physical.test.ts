import { describe, expect, it } from "vitest";
import type { CoachTodo } from "@/api/coachPhysical";
import {
	cellKey,
	effortSeries,
	formatLoad,
	formatNumber,
	gridFromValues,
	hooperSeries,
	metricData,
	parseResult,
	shortDate,
	todoHref,
	todoText,
	valuesFromGrid,
	weeklyLoadData,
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
			invalid: 1,
		});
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

	it("builds chart series, leaving out sessions without the value", () => {
		const sessions = [
			{ date: "2026-10-01", kind: "TRAINING", rpe: 5, minutes: 90, load: 450, hooper: 12 },
			{ date: "2026-10-03", kind: "GAME", rpe: null, minutes: null, load: null, hooper: null },
			{ date: "2026-10-05", kind: "TRAINING", rpe: 7, minutes: 90, load: 630, hooper: null },
		] as const;
		expect(effortSeries(sessions)).toEqual([
			{ label: "01/10", value: 5 },
			{ label: "05/10", value: 7 },
		]);
		expect(hooperSeries(sessions)).toEqual([{ label: "01/10", value: 12 }]);
		expect(weeklyLoadData([{ weekStart: "2026-10-05", load: 700 }])).toEqual([
			{ label: "05/10", values: { load: 700 } },
		]);
		expect(
			metricData({
				metricId: "m",
				name: "CMJ",
				unit: "cm",
				higherIsBetter: true,
				points: [{ date: "2026-09-01", value: 28.5 }],
			}),
		).toEqual([{ label: "01/09", value: 28.5 }]);
	});

	it("words each to-do and says where it leads", () => {
		expect(todoText(todo({}))).toBe(
			"Falta registar as presenças do treino de 13/10/2026 (Iniciados A)",
		);
		expect(todoHref(todo({}))).toBe("/treinador/equipas/t1/presencas/e1");
		expect(todoText(todo({ type: "CALL_UP_MISSING" }))).toContain("ainda não tem convocatória");
		expect(todoHref(todo({ type: "CALL_UP_MISSING" }))).toBe(
			"/treinador/equipas/t1/jogos/e1/convocatoria",
		);
		expect(todoHref(todo({ type: "RESULT_MISSING" }))).toBe("/treinador/equipas/t1/jogos/e1");
		const injured = todo({ type: "INJURY_OPEN", athleteId: "a1", athleteName: "Ana" });
		expect(todoText(injured)).toBe("Ana (Iniciados A) está lesionado desde 13/10/2026");
		expect(todoHref(injured)).toBe("/treinador/atletas/a1/fisico");
		const load = todo({ type: "LOAD_FLAG", athleteId: "a1", athleteName: "Ana", detail: "LOW" });
		expect(todoText(load)).toContain("descida grande de carga");
		expect(todoText({ ...load, detail: "HIGH" })).toContain("subida grande de carga");
		expect(todoHref(todo({ type: "PROFILE_INCOMPLETE" }))).toBeNull();
	});
});
