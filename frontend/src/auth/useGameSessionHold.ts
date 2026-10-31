import { useEffect } from "react";
import { clearGameHold, holdForGame, recordActivity } from "./idleSession";

const RENEW_MS = 5 * 60_000;

/**
 * No idle sign-out while a game is being recorded: the coach watches the court, not the screen,
 * for longer than the idle timeout. A reload keeps the hold; leaving the game ends it, and the idle
 * clock starts from that moment.
 */
export function useGameSessionHold(active: boolean): void {
	useEffect(() => {
		if (!active) return;
		holdForGame(Date.now());
		const timer = window.setInterval(() => holdForGame(Date.now()), RENEW_MS);
		return () => {
			window.clearInterval(timer);
			clearGameHold();
			recordActivity(Date.now());
		};
	}, [active]);
}
