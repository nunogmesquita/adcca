import type { Blackout, TeamEvent, TeamEventType } from "@/api/coachCalendar";
import type { SeasonPlan, TrainingBlock } from "@/api/coachPlan";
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

/** Where an event of the plan opens. */
export function eventHref(teamId: string, event: TeamEvent): string {
	const team = `/treinador/equipas/${teamId}`;
	if (event.type === "TRAINING") return `${team}/treinos/${event.id}`;
	return event.type === "GAME" ? `${team}/jogos/${event.id}` : `${team}/planos/microciclo`;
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
