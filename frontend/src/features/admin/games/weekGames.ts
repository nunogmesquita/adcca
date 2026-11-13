import type { AdminGame } from "@/api/adminGames";
import { addDays, startOfWeek, weekdayIndex } from "@/features/coach/calendar/calendarDates";

const SATURDAY = 5;

/**
 * The week the admin most likely wants: on a weekend, this one (scores come in as games end);
 * on a weekday, the one just gone.
 */
export function defaultWeek(today: string): string {
	const monday = startOfWeek(today);
	return weekdayIndex(today) >= SATURDAY ? monday : addDays(monday, -7);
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
