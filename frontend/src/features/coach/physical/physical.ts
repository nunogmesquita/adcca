import type {
	AssessmentValue,
	CoachTodo,
	MeasurementPoint,
	MetricSeries,
	SessionPoint,
	WeekLoad,
} from "@/api/coachPhysical";
import type { BarChartDataPoint, LineChartDataPoint } from "@/components/charts";
import { t } from "@/i18n";

/** 13/10 from 2026-10-13: enough for a chart axis. */
export function shortDate(iso: string): string {
	const [, month, day] = iso.split("-");
	return `${day}/${month}`;
}

/** A number as people write it here: a decimal comma, and no more than two decimals shown. */
export function formatNumber(value: number, decimals = 2): string {
	return value.toLocaleString("pt-PT", { maximumFractionDigits: decimals });
}

/** A date's points on a chart, oldest first. */
export function measurementData(points: readonly MeasurementPoint[]): LineChartDataPoint[] {
	return points.map((p) => ({ label: shortDate(p.date), value: p.value }));
}

export const formatLoad = (value: number): string => formatNumber(value, 0);

/** A change as a coach reads it: +8% or -3%. */
export function formatChange(percent: number): string {
	return `${percent > 0 ? "+" : ""}${formatNumber(percent, 0)}%`;
}

/** Reads what was typed in a result cell; a comma or a point both mean decimals. Null: nothing typed. */
export function parseResult(text: string): number | null | "invalid" {
	const trimmed = text.trim();
	if (trimmed === "") return null;
	const normalised = trimmed.replace(",", ".");
	if (!/^\d+(\.\d+)?$/.test(normalised)) return "invalid";
	return Number(normalised);
}

export const cellKey = (athleteId: string, metricId: string) => `${athleteId}|${metricId}`;

/** What is typed in the grid, keyed by athlete and test. */
export type ResultGrid = Record<string, string>;

export function gridFromValues(values: readonly AssessmentValue[]): ResultGrid {
	return Object.fromEntries(
		values.map((v) => [cellKey(v.athleteId, v.metricId), String(v.value).replace(".", ",")]),
	);
}

/** The values to send, and how many cells hold something that is not a number. */
export function valuesFromGrid(grid: ResultGrid): { values: AssessmentValue[]; invalid: number } {
	const values: AssessmentValue[] = [];
	let invalid = 0;
	for (const [key, text] of Object.entries(grid)) {
		const parsed = parseResult(text);
		if (parsed === "invalid") invalid += 1;
		else if (parsed !== null) {
			const [athleteId, metricId] = key.split("|") as [string, string];
			values.push({ athleteId, metricId, value: parsed });
		}
	}
	return { values, invalid };
}

export function weeklyLoadData(weeks: readonly WeekLoad[]): BarChartDataPoint[] {
	return weeks.map((w) => ({ label: shortDate(w.weekStart), values: { load: w.load } }));
}

export function effortSeries(sessions: readonly SessionPoint[]): LineChartDataPoint[] {
	return sessions.flatMap((s) =>
		s.rpe == null ? [] : [{ label: shortDate(s.date), value: s.rpe }],
	);
}

export function hooperSeries(sessions: readonly SessionPoint[]): LineChartDataPoint[] {
	return sessions.flatMap((s) =>
		s.hooper == null ? [] : [{ label: shortDate(s.date), value: s.hooper }],
	);
}

export function metricData(series: MetricSeries): LineChartDataPoint[] {
	return series.points.map((p) => ({ label: shortDate(p.date), value: p.value }));
}

/** The sentence a to-do reads as. */
export function todoText(todo: CoachTodo): string {
	const params = {
		date: todo.date ? todo.date.split("-").reverse().join("/") : "",
		team: todo.teamName ?? "",
		athlete: todo.athleteName ?? "",
	};
	switch (todo.type) {
		case "ATTENDANCE_MISSING":
			return Number(todo.detail) > 1
				? t("coach.todos.ATTENDANCE_MISSING_MANY", { ...params, count: todo.detail ?? "" })
				: t("coach.todos.ATTENDANCE_MISSING", params);
		case "CALL_UP_MISSING":
			return t("coach.todos.CALL_UP_MISSING", params);
		case "RESULT_MISSING":
			return t("coach.todos.RESULT_MISSING", params);
		case "EFFORT_MISSING":
			return t("coach.todos.EFFORT_MISSING", params);
		case "INJURY_OPEN":
			return t("coach.todos.INJURY_OPEN", params);
		case "PLAN_MISSING":
			return t("coach.todos.PLAN_MISSING", params);
		case "GROWTH_DUE":
			return t("coach.todos.GROWTH_DUE", { ...params, count: todo.detail ?? "" });
		case "EMD_DUE":
			return t("coach.todos.EMD_DUE", { ...params, count: todo.detail ?? "" });
		case "MODELO2_DUE":
			return t("coach.todos.MODELO2_DUE", { ...params, count: todo.detail ?? "" });
		default:
			return "";
	}
}

/**
 * One line per team for trainings without attendance, however many: a season generated from
 * September onwards would otherwise list every past training. The line names the most recent one
 * and leads to it; [CoachTodo.detail] carries how many there are.
 */
export function groupMissingAttendance(todos: readonly CoachTodo[]): CoachTodo[] {
	const missing = new Map<string, CoachTodo[]>();
	for (const todo of todos) {
		if (todo.type !== "ATTENDANCE_MISSING") continue;
		const key = todo.teamId ?? "";
		missing.set(key, [...(missing.get(key) ?? []), todo]);
	}
	const shown = new Set<string>();
	const result: CoachTodo[] = [];
	for (const todo of todos) {
		if (todo.type !== "ATTENDANCE_MISSING") {
			result.push(todo);
			continue;
		}
		const key = todo.teamId ?? "";
		if (shown.has(key)) continue;
		shown.add(key);
		const group = missing.get(key) ?? [todo];
		const latest = group.reduce((a, b) => ((b.date ?? "") > (a.date ?? "") ? b : a));
		result.push(group.length > 1 ? { ...latest, detail: String(group.length) } : latest);
	}
	return result;
}

/** Where a to-do leads, or null for those the dashboard shows elsewhere. */
export function todoHref(todo: CoachTodo): string | null {
	const team = `/treinador/equipas/${todo.teamId}`;
	switch (todo.type) {
		case "ATTENDANCE_MISSING":
			return `${team}/presencas/${todo.eventId}`;
		case "CALL_UP_MISSING":
			return `${team}/jogos/${todo.eventId}/convocatoria`;
		case "RESULT_MISSING":
			return `${team}/jogos/${todo.eventId}`;
		case "EFFORT_MISSING":
			return `${team}/jogos/${todo.eventId}/esforco`;
		case "INJURY_OPEN":
			return `/treinador/atletas/${todo.athleteId}/fisico`;
		case "PLAN_MISSING":
			return `${team}/planos/microciclo`;
		case "GROWTH_DUE":
			return `${team}/fisico/avaliacoes/nova`;
		case "EMD_DUE":
		case "MODELO2_DUE":
			return `${team}/plantel`;
		default:
			return null;
	}
}
