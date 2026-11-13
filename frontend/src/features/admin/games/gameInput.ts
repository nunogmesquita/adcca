import type { TeamEvent, TeamEventInput } from "@/api/coachCalendar";
import { type GameForm, toGameDetails, toGameForm } from "@/features/coach/calendar/gameForm";

/** A saved game sent back with some of its fields changed, keeping the rest as it is. */
export function gameInput(
	event: TeamEvent,
	change: Partial<GameForm>,
	sets = false,
): TeamEventInput {
	if (!event.game) throw new Error("Not a game");
	return {
		type: "GAME",
		title: null,
		startsAt: event.startsAt,
		endsAt: event.endsAt,
		location: null,
		notes: event.notes,
		version: event.version,
		timeTbd: event.timeTbd ?? false,
		game: toGameDetails({ ...toGameForm(event.game), ...change }, sets),
	};
}
