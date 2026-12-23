import type {
	AssessmentCell,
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

/** What a cell holds when the athlete does not do that test in this session. */
export const NOT_APPLICABLE = "N/A";

/**
 * Reads what was typed in a result cell; a comma or a point both mean decimals. Null: nothing to
 * count, either still to be done or N/A.
 */
export function parseResult(text: string): number | null | "invalid" {
	const trimmed = text.trim();
	if (trimmed === "" || trimmed === NOT_APPLICABLE) return null;
	const normalised = trimmed.replace(",", ".");
	if (!/^\d+(\.\d+)?$/.test(normalised)) return "invalid";
	return Number(normalised);
}

export const cellKey = (athleteId: string, metricId: string) => `${athleteId}|${metricId}`;

/** What is typed in the grid, keyed by athlete and test. */
export type ResultGrid = Record<string, string>;

export function gridFromValues(
	values: readonly AssessmentValue[],
	notApplicable: readonly AssessmentCell[] = [],
): ResultGrid {
	return Object.fromEntries([
		...values.map((v) => [cellKey(v.athleteId, v.metricId), String(v.value).replace(".", ",")]),
		...notApplicable.map((cell) => [cellKey(cell.athleteId, cell.metricId), NOT_APPLICABLE]),
	]);
}

/** The results and N/A marks to send, and how many cells hold something that is not a number. */
export function valuesFromGrid(grid: ResultGrid): {
	values: AssessmentValue[];
	notApplicable: AssessmentCell[];
	invalid: number;
} {
	const values: AssessmentValue[] = [];
	const notApplicable: AssessmentCell[] = [];
	let invalid = 0;
	for (const [key, text] of Object.entries(grid)) {
		const [athleteId, metricId] = key.split("|") as [string, string];
		const parsed = parseResult(text);
		if (parsed === "invalid") invalid += 1;
		else if (parsed !== null) values.push({ athleteId, metricId, value: parsed });
		else if (text === NOT_APPLICABLE) notApplicable.push({ athleteId, metricId });
	}
	return { values, notApplicable, invalid };
}

/** The average of a column's results, with N/A and empty cells left out; "" with no results. */
export function averageText(cells: readonly string[]): string {
	const numbers = cells.map(parseResult).filter((value) => typeof value === "number");
	if (numbers.length === 0) return "";
	return formatNumber(numbers.reduce((sum, value) => sum + value, 0) / numbers.length);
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
		opponent: todo.detail ?? "",
	};
	switch (todo.type) {
		case "ATTENDANCE_MISSING":
			return Number(todo.detail) > 1
				? t("coach.todos.ATTENDANCE_MISSING_MANY", { ...params, count: todo.detail ?? "" })
				: t("coach.todos.ATTENDANCE_MISSING", params);
		case "INJURY_OPEN":
			return t("coach.todos.INJURY_OPEN", params);
		case "PLAN_MISSING":
			return t("coach.todos.PLAN_MISSING", params);
		case "EMD_DUE":
			return t("coach.todos.EMD_DUE", { ...params, count: todo.detail ?? "" });
		case "MODELO2_DUE":
			return t("coach.todos.MODELO2_DUE", { ...params, count: todo.detail ?? "" });
		case "CALLUP_MISSING":
		case "GAME_STILL_LIVE":
		case "INJURY_TO_RECORD":
			return t(`coach.todos.${todo.type}`, params);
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
		case "INJURY_OPEN":
			return `/treinador/atletas/${todo.athleteId}/fisico`;
		case "PLAN_MISSING":
			return `${team}/planos/microciclo`;
		case "EMD_DUE":
		case "MODELO2_DUE":
			return `${team}/plantel`;
		case "CALLUP_MISSING":
			return `${team}/jogos/${todo.eventId}/convocatoria`;
		case "GAME_STILL_LIVE":
			return `${team}/jogos/${todo.eventId}/ao-vivo`;
		case "INJURY_TO_RECORD":
			return `/treinador/atletas/${todo.athleteId}/fisico`;
		default:
			return null;
	}
}
