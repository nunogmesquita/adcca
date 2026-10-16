import { useOutletContext } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";

/** What the game page shares with its tabs. */
export interface GameOutletContext {
	/** The calendar event of the game, with its details. */
	event: TeamEvent;
	/** Reload the game after the tab changed something it shows (the result, for example). */
	reload: () => Promise<void>;
}

export const useGame = () => useOutletContext<GameOutletContext>();
