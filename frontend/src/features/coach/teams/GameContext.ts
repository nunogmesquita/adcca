import { useOutletContext } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";

/** What the game page shares with its tabs. */
export interface GameOutletContext {
	/** The calendar event of the game, with its details. */
	event: TeamEvent;
	/** Reload the game after the tab changed something it shows (the result, for example). */
	reload: () => Promise<void>;
	/** The team's other games on the same day, as at a tournament or concentração. */
	sameDayGames?: TeamEvent[];
}

export const useGame = () => useOutletContext<GameOutletContext>();
