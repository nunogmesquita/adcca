import type { TeamCalendar } from "@/api/coachCalendar";
import { fetchWeekPlan, type SeasonPlan } from "@/api/coachPlan";
import { fetchWarmup, type WarmupContent } from "@/api/coachWarmup";
import { t } from "@/i18n";
import { formatMonth } from "@/utils/dateUtils";

const dayMonth = new Intl.DateTimeFormat("pt-PT", {
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});
const formatDayMonth = (day: string) => dayMonth.format(new Date(`${day}T00:00:00Z`));

import {
	addDays,
	lisbonParts,
	monthKey,
	monthStart,
	monthsBetween,
	startOfWeek,
} from "../calendar/calendarDates";
import { gameResultLine } from "../calendar/eventStyle";
import type { A4SheetChoice } from "../components/A4ExportDialog";
import { weekNumber } from "../plan/seasonPlan";
import { monthSheet } from "./monthSheet";
import { seasonSheet } from "./seasonSheet";
import { warmupSheet } from "./warmupSheet";
import { weekSheet } from "./weekSheet";

interface PlanSheetsInput {
	readonly teamId: string;
	readonly team: string;
	readonly sport: string;
	readonly season: string;
	/** The season's competitions, as the Macrociclo lists them under its band. */
	readonly competitions: readonly string[];
	readonly plan: SeasonPlan;
	readonly calendar: TeamCalendar;
	/** The week and month in view. */
	readonly focus: string;
	readonly today: string;
	/** The UEFA C emphasis on the week. */
	readonly suggest: boolean;
}

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function warmupChoice(
	team: string,
	season: string,
	content: () => Promise<WarmupContent> | WarmupContent,
	game?: Parameters<typeof warmupSheet>[1]["game"],
): A4SheetChoice {
	return {
		id: "warmup",
		label: t("coach.print.sheetWarmup"),
		hint: t("coach.print.hintWarmup"),
		landscape: false,
		fileName: `aquecimento-${slug(team)}`,
		options: [],
		draw: async (sheet) => warmupSheet(sheet, { team, season, content: await content(), game }),
	};
}

/** The week's sheet needs what happened before it: the last result. */
function lastResult(events: TeamCalendar["events"], monday: string): string | null {
	const last = events
		.filter((e) => lisbonParts(e.startsAt).date < monday && gameResultLine(e))
		.at(-1);
	return last ? gameResultLine(last) : null;
}

/** The month's sheet names its next game: from today on, or the month's first if it is ahead. */
function monthGame(events: TeamCalendar["events"], month: string, today: string) {
	const first = monthStart(month);
	const from = first > today ? first : today;
	return (
		events.find((e) => {
			const { date } = lisbonParts(e.startsAt);
			return e.type === "GAME" && date >= from && monthKey(date) === month;
		}) ?? null
	);
}

/** Every Monday of the season, from the week of its first training to the week of its last. */
export function seasonMondays(start: string, end: string): string[] {
	const mondays: string[] = [];
	for (let monday = startOfWeek(start); monday <= end; monday = addDays(monday, 7)) {
		mondays.push(monday);
	}
	return mondays;
}

/**
 * What the Plano tab can export: any week or month of the season (the one in view picked at
 * first), the year, and the warm-up.
 */
export function planSheets(input: PlanSheetsInput): A4SheetChoice[] {
	const { teamId, team, sport, season, competitions, plan, calendar, focus, today, suggest } =
		input;
	const { settings, events, blackouts } = calendar;
	const week = (monday: string) => weekNumber(settings.trainingStart, monday);
	const weekLabel = (monday: string) =>
		`${t("coach.yearPlan.weekTitle", { number: String(week(monday)) })}, ${formatDayMonth(monday)} a ${formatDayMonth(addDays(monday, 6))}`;
	const months = monthsBetween(settings.trainingStart, settings.trainingEnd);
	const focusMonday = startOfWeek(focus);
	const focusMonth = monthKey(focus);

	return [
		{
			id: "week",
			label: t("coach.print.sheetWeek"),
			hint: weekLabel(focusMonday),
			landscape: true,
			fileName: `microciclo-${week(focusMonday)}-${slug(team)}`,
			options: [],
			periods: {
				label: t("coach.print.pickWeek"),
				initial: focusMonday,
				choices: seasonMondays(settings.trainingStart, settings.trainingEnd).map((monday) => ({
					value: monday,
					label: weekLabel(monday),
					fileName: `microciclo-${week(monday)}-${slug(team)}`,
				})),
			},
			draw: async (sheet, _options, picked) => {
				const monday = picked ?? focusMonday;
				return weekSheet(sheet, {
					team,
					sport,
					season,
					number: week(monday),
					monday,
					events,
					week: await fetchWeekPlan(teamId, monday),
					suggest,
					lastGame: lastResult(events, monday),
				});
			},
		},
		{
			id: "month",
			label: t("coach.print.sheetMonth"),
			hint: formatMonth(focusMonth, "long"),
			landscape: true,
			fileName: `mesociclo-${focusMonth}-${slug(team)}`,
			options: [],
			periods: {
				label: t("coach.print.pickMonth"),
				initial: focusMonth,
				choices: months.map((month) => ({
					value: month,
					label: formatMonth(month, "long"),
					fileName: `mesociclo-${month}-${slug(team)}`,
				})),
			},
			draw: (sheet, _options, picked) => {
				const month = picked ?? focusMonth;
				return monthSheet(sheet, {
					team,
					season,
					month,
					seasonStart: settings.trainingStart,
					events,
					blackouts,
					blocks: plan.blocks,
					game: monthGame(events, month, today),
				});
			},
		},
		{
			id: "season",
			label: t("coach.print.sheetSeason"),
			hint: t("coach.print.hintSeason"),
			landscape: true,
			fileName: `macrociclo-${slug(team)}`,
			options: [],
			draw: (sheet) =>
				seasonSheet(sheet, {
					team,
					season,
					competitions,
					months,
					seasonStart: settings.trainingStart,
					plan,
					events,
					blackouts,
				}),
		},
		warmupChoice(team, season, async () => (await fetchWarmup(teamId)).content),
	];
}
