import type { Blackout, TeamEvent, TeamEventType } from "@/api/coachCalendar";
import type { SeasonPlan, TrainingBlock } from "@/api/coachPlan";
import { t } from "@/i18n";
import {
	lisbonParts,
	monthEnd,
	monthStart,
	startOfWeek,
	weekdayIndex,
} from "../calendar/calendarDates";

/** The most telling thing on a day comes first: a game outweighs the training around it. */
const PRIORITY: readonly TeamEventType[] = [
	"TOURNAMENT",
	"GAME",
	"PHYSICAL_TEST",
	"RECOVERY",
	"GAME_ANALYSIS",
	"MEETING_PARENTS",
	"MEETING_ATHLETES",
	"OTHER",
	"TRAINING",
];

/** Columns in a year sheet: the longest month starting on a Sunday, so weekdays line up. */
export const YEAR_COLUMNS = 37;

const DAY_MS = 86_400_000;

export type SeasonPeriod = "PRE_COMPETITIVE" | "COMPETITIVE" | "OFF_SEASON";

export function eventsByDay(events: readonly TeamEvent[]): Map<string, TeamEvent[]> {
	const days = new Map<string, TeamEvent[]>();
	for (const event of events) {
		const day = lisbonParts(event.startsAt).date;
		days.set(day, [...(days.get(day) ?? []), event]);
	}
	return days;
}

/** What a day is shown as on the plan, when anything is on. */
export function mainKind(events: readonly TeamEvent[]): TeamEventType | null {
	return PRIORITY.find((kind) => events.some((event) => event.type === kind)) ?? null;
}

/**
 * The event that holds a day's session on the week: its first training, so the training's parts
 * stay in view when a meeting or an analysis is added that day; else the day's main kind.
 */
export function sessionEvent(events: readonly TeamEvent[]): TeamEvent | undefined {
	const training = events.find((event) => event.type === "TRAINING");
	if (training) return training;
	const kind = mainKind(events);
	return kind ? events.find((event) => event.type === kind) : undefined;
}

/**
 * A day's events besides the one its session block shows, by time: those before it go above the
 * session on the week, those after it below.
 */
export function eventsAround(
	events: readonly TeamEvent[],
	main: TeamEvent | undefined,
): { before: TeamEvent[]; after: TeamEvent[] } {
	const rest = events
		.filter((event) => event !== main)
		.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
	if (!main) return { before: [], after: rest };
	return {
		before: rest.filter((event) => event.startsAt < main.startsAt),
		after: rest.filter((event) => event.startsAt >= main.startsAt),
	};
}

/** The page of a training or a game; other events have none. */
export function eventHref(teamId: string, event: TeamEvent): string | null {
	const team = `/treinador/equipas/${teamId}`;
	if (event.type === "TRAINING") return `${team}/treinos/${event.id}`;
	return event.type === "GAME" ? `${team}/jogos/${event.id}` : null;
}

/** Weeks count from the one the season starts in. */
export function weekNumber(seasonStart: string, monday: string): number {
	const weeks = Date.parse(monday) - Date.parse(startOfWeek(seasonStart));
	return Math.round(weeks / (7 * DAY_MS)) + 1;
}

/** "2026/2027", from the training period. */
export function seasonLabel(settings: { trainingStart: string; trainingEnd: string }): string {
	return `${settings.trainingStart.slice(0, 4)}/${settings.trainingEnd.slice(0, 4)}`;
}

export function blockOn(blocks: readonly TrainingBlock[], day: string): TrainingBlock | null {
	return blocks.find((block) => block.startsOn <= day && day <= block.endsOn) ?? null;
}

/** One thing on a day of the year sheet: what kind it is, and the few words that say what. */
export interface DayEntry {
	kind: TeamEventType | "HOLIDAY" | "PAUSE";
	lines: string[];
	/** The whole thing in one line, for the tooltip and screen readers. */
	label: string;
	/** The event it opens, when it is one. */
	event?: TeamEvent;
}

/** "4ª J." for a numbered round, the round as typed otherwise; friendlies say so. */
function gameHead(event: TeamEvent): string {
	const round = event.game?.round?.trim();
	if (round) return /^\d+$/.test(round) ? t("coach.yearPlan.hint.round", { round }) : round;
	return event.game?.official === false
		? t("coach.yearPlan.hint.friendly")
		: t("coach.calendar.type.GAME");
}

function eventLines(event: TeamEvent): string[] {
	const time = event.timeTbd ? null : lisbonParts(event.startsAt).time;
	const hint = (key: TeamEventType | "timeTbd") => t(`coach.yearPlan.hint.${key}`);
	switch (event.type) {
		case "TRAINING":
			return [
				event.utNumber != null
					? t("coach.calendar.utLabel", { number: String(event.utNumber) })
					: hint("TRAINING"),
				...(event.title ? [event.title] : []),
			];
		case "GAME": {
			const game = event.game;
			const result = game?.result.goalsFor != null && game.result.goalsAgainst != null;
			const opponent = game
				? `${game.homeAway === "HOME" ? "vs" : "@"} ${game.opponent}`
				: (event.title ?? "");
			const last = result
				? `${game?.result.goalsFor}-${game?.result.goalsAgainst}`
				: (time ?? hint("timeTbd"));
			return [gameHead(event), opponent, last].filter(Boolean);
		}
		default:
			return [event.title || hint(event.type), ...(time ? [time] : [])];
	}
}

/**
 * What the year sheet writes in a day: the holiday or pause first, then each event in the order it
 * happens, each in two or three short lines.
 */
export function dayEntries(
	day: string,
	events: readonly TeamEvent[],
	blackouts: readonly Blackout[],
): DayEntry[] {
	const entries: DayEntry[] = blackouts
		.filter((b) => b.startDate <= day && day <= b.endDate)
		.slice(0, 1)
		.map((b) =>
			b.kind === "HOLIDAY"
				? { kind: "HOLIDAY", lines: [t("coach.yearPlan.hint.HOLIDAY")], label: b.name }
				: { kind: "PAUSE", lines: [b.name], label: b.name },
		);
	const ordered = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
	for (const event of ordered) {
		const lines = eventLines(event);
		entries.push({ kind: event.type, lines, label: lines.join(" "), event });
	}
	return entries;
}

/** The holiday or the team's pause that covers a day, if any; a holiday first. */
export function blackoutOn(blackouts: readonly Blackout[], day: string): Blackout | null {
	const covering = blackouts.filter((b) => b.startDate <= day && day <= b.endDate);
	return covering.find((b) => b.kind === "HOLIDAY") ?? covering[0] ?? null;
}

export function isPause(blackouts: readonly Blackout[], day: string): boolean {
	return blackouts.some((b) => b.startDate <= day && day <= b.endDate);
}

/** The month's days in their weekday columns, null where the month has no day. */
export function yearRow(month: string): (string | null)[] {
	const first = monthStart(month);
	const last = monthEnd(month);
	const offset = weekdayIndex(first);
	return Array.from({ length: YEAR_COLUMNS }, (_, column) => {
		const number = column - offset + 1;
		const day = `${month}-${String(number).padStart(2, "0")}`;
		return number >= 1 && day <= last ? day : null;
	});
}

export function periodOf(plan: SeasonPlan, day: string): SeasonPeriod | null {
	if (!plan.competitiveStart || !plan.competitiveEnd) return null;
	if (day < plan.competitiveStart) return "PRE_COMPETITIVE";
	return day > plan.competitiveEnd ? "OFF_SEASON" : "COMPETITIVE";
}

/** How many of the given months fall in each period, counted by their middle. */
export function periodMonths(plan: SeasonPlan, months: readonly string[]) {
	const counts = new Map<SeasonPeriod, number>();
	for (const month of months) {
		const period = periodOf(plan, `${month}-15`);
		if (period) counts.set(period, (counts.get(period) ?? 0) + 1);
	}
	return (["PRE_COMPETITIVE", "COMPETITIVE", "OFF_SEASON"] as const)
		.filter((period) => counts.has(period))
		.map((period) => ({ period, months: counts.get(period) as number }));
}
