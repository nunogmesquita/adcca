import type { TeamCalendar } from "@/api/coachCalendar";
import { fetchWeekPlan, type SeasonPlan } from "@/api/coachPlan";
import { fetchWarmup, type WarmupContent } from "@/api/coachWarmup";
import { t } from "@/i18n";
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

const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "long", timeZone: "UTC" });

interface PlanSheetsInput {
	readonly teamId: string;
	readonly team: string;
	readonly sport: string;
	readonly season: string;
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

/** What the Plano tab can export: the week and month in view, the year, and the warm-up. */
export function planSheets(input: PlanSheetsInput): A4SheetChoice[] {
	const { teamId, team, sport, season, plan, calendar, focus, today, suggest } = input;
	const { settings, events, blackouts, notes } = calendar;
	const monday = startOfWeek(focus);
	const month = monthKey(focus);
	const number = weekNumber(settings.trainingStart, monday);
	const first = monthStart(month);
	// biome-ignore lint/complexity/useMathMinMax: ISO date strings, not numbers
	const from = first > today ? first : today;
	const game =
		events.find((e) => {
			const { date } = lisbonParts(e.startsAt);
			return e.type === "GAME" && date >= from && monthKey(date) === month;
		}) ?? null;
	const lastGame = events
		.filter((e) => lisbonParts(e.startsAt).date < monday && gameResultLine(e))
		.at(-1);

	return [
		{
			id: "week",
			label: t("coach.print.sheetWeek"),
			hint: `${t("coach.yearPlan.weekLabel", { number: String(number) })}, ${monday.slice(8)} a ${addDays(monday, 6).slice(8)}`,
			landscape: true,
			fileName: `semana-${number}-${slug(team)}`,
			options: ["handFill", "internalNotes"],
			draw: async (sheet, options) =>
				weekSheet(
					sheet,
					{
						team,
						sport,
						season,
						number,
						monday,
						events,
						week: await fetchWeekPlan(teamId, monday),
						suggest,
						lastGame: lastGame ? gameResultLine(lastGame) : null,
					},
					options,
				),
		},
		{
			id: "month",
			label: t("coach.print.sheetMonth"),
			hint: monthFormat.format(new Date(`${first}T00:00:00Z`)),
			landscape: true,
			fileName: `mes-${month}-${slug(team)}`,
			options: ["handFill", "internalNotes"],
			draw: (sheet, options) =>
				monthSheet(
					sheet,
					{
						team,
						season,
						month,
						seasonStart: settings.trainingStart,
						events,
						blackouts,
						blocks: plan.blocks,
						game,
						note: notes.find((n) => n.key === month)?.note,
					},
					options,
				),
		},
		{
			id: "season",
			label: t("coach.print.sheetSeason"),
			hint: t("coach.print.hintSeason"),
			landscape: false,
			fileName: `epoca-${slug(team)}`,
			options: [],
			draw: (sheet) =>
				seasonSheet(sheet, {
					team,
					season,
					months: monthsBetween(settings.trainingStart, settings.trainingEnd),
					plan,
					events,
					blackouts,
				}),
		},
		warmupChoice(team, season, async () => (await fetchWarmup(teamId)).content),
	];
}
