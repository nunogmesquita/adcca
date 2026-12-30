import type { TeamEvent } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { lisbonParts, weekDays } from "../calendar/calendarDates";
import { eventsByDay } from "./seasonPlan";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

/** "Segunda" to "Domingo", the columns of a week or a month of the plan. */
export const weekdayNames = (): string[] =>
	WEEKDAYS.map((day) => t(`coach.yearPlan.weekday.${day}`));

const shortMonth = new Intl.DateTimeFormat("pt-PT", { month: "short", timeZone: "UTC" });

/** "13 out" for a "YYYY-MM-DD" day. */
export function dayAndMonth(day: string): string {
	return `${Number(day.slice(8))} ${shortMonth.format(new Date(`${day}T00:00:00Z`)).replace(".", "")}`;
}

/** The days a game is on, which the others are counted from ("J-3"). */
export function gameDaysOf(events: readonly TeamEvent[]): Set<string> {
	return new Set(events.filter((e) => e.type === "GAME").map((e) => lisbonParts(e.startsAt).date));
}

/** A week of the plan, for the screen and for its printed sheet: its days and what is on them. */
export function weekOutline(monday: string, events: readonly TeamEvent[]) {
	const days = weekDays(monday);
	const byDay = eventsByDay(events);
	const trainings = days.flatMap((d) => byDay.get(d) ?? []).filter((e) => e.type === "TRAINING");
	return { days, byDay, gameDays: gameDaysOf(events), trainings };
}
