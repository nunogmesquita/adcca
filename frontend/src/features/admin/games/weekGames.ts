import type { AdminGame } from "@/api/adminGames";
import { addDays, startOfWeek, weekdayIndex } from "@/features/coach/calendar/calendarDates";
import { seasonBounds } from "@/utils/seasonBounds";

const SATURDAY = 5;

/**
 * The week the admin most likely wants: on a weekend, this one (scores come in as games end);
 * on a weekday, the one just gone.
 */
export function defaultWeek(today: string): string {
	const monday = startOfWeek(today);
	return weekdayIndex(today) >= SATURDAY ? monday : addDays(monday, -7);
}

/** The Mondays of the first and last weeks that touch the season (1 August to 31 July). */
export function seasonWeeks(season: string): { first: string; last: string } | null {
	const bounds = seasonBounds(season);
	return bounds && { first: startOfWeek(bounds.from), last: startOfWeek(bounds.to) };
}

/** [monday] kept inside the season: a week before it opens on the first, one after on the last. */
export function clampWeek(monday: string, season: string): string {
	const weeks = seasonWeeks(season);
	if (!weeks) return monday;
	if (monday < weeks.first) return weeks.first;
	if (monday > weeks.last) return weeks.last;
	return monday;
}

/** A game that ended with no score yet and is still on; the server's bell waits three hours more. */
export function lacksResult(game: AdminGame, now: number): boolean {
	const { event } = game;
	return (
		event.game?.status === "SCHEDULED" &&
		event.game.result.goalsFor == null &&
		Date.parse(event.endsAt) <= now
	);
}
