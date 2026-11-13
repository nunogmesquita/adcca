import { useEffect } from "react";
import { type Agenda, fetchAgenda } from "@/api/agenda";
import { useAsync } from "@/hooks/useAsync";

/** How often a page with a running game asks again for the score. */
export const LIVE_REFRESH_MS = 30_000;

/**
 * The public agenda of a week (this one when left out). While a game is running it refreshes
 * every 30 seconds, and only while the page is on screen.
 */
export function useAgenda(week?: string, sport?: string) {
	const state = useAsync<Agenda>(() => fetchAgenda(week, sport), [week, sport]);
	const live = state.data?.anyLive ?? false;
	const { reload } = state;

	useEffect(() => {
		if (!live) return;
		const timer = window.setInterval(() => {
			if (document.visibilityState === "visible") reload();
		}, LIVE_REFRESH_MS);
		return () => window.clearInterval(timer);
	}, [live, reload]);

	return state;
}
