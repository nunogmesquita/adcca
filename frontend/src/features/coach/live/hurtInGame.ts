import type { HurtInGame } from "../components/GameInjuryOffer";
import { gameTime, type LiveEvent, sortEvents } from "./liveGame";
import { type LivePlayer, playerLabel } from "./livePlayers";

/** Each of our players tagged hurt in the game, once, with the game minute of the first time. */
export function hurtInGame(
	events: readonly LiveEvent[],
	players: readonly LivePlayer[],
	firstHalf: number,
): HurtInGame[] {
	const byId = new Map(players.map((p) => [p.id, p]));
	const seen = new Set<string>();
	return sortEvents(events).flatMap((e) => {
		if (e.type !== "INJURY" || !e.athleteId || seen.has(e.athleteId)) return [];
		seen.add(e.athleteId);
		const player = byId.get(e.athleteId);
		const minute = Math.max(1, Math.ceil(gameTime(e.half, e.second, firstHalf) / 60));
		return [{ athleteId: e.athleteId, name: player ? playerLabel(player) : "", minute }];
	});
}
