import type { CallUpPlayer } from "@/api/coachGames";
import type { PlayerPosition } from "@/utils/playerPosition";
import { byName } from "@/utils/portugueseOrder";
import { shortName } from "@/utils/shortName";

/** A player as the live screens show them. */
export interface LivePlayer {
	id: string;
	name: string;
	jerseyNumber: number | null;
	/** From the athlete's record; places them on the court. Missing on snapshots saved before. */
	position?: PlayerPosition | null;
	photoUrl?: string | null;
}

export const toLivePlayers = (called: readonly CallUpPlayer[]): LivePlayer[] =>
	called
		.filter((p) => p.called)
		.map((p) => ({
			id: p.athleteId,
			name: p.name,
			jerseyNumber: p.jerseyNumber,
			position: p.position,
			photoUrl: p.photoUrl ?? null,
		}))
		.sort((a, b) => (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999) || byName(a, b));

export const playerLabel = (p: LivePlayer) =>
	p.jerseyNumber == null ? shortName(p.name) : `${p.jerseyNumber} · ${shortName(p.name)}`;

/** Looks players up by id, in the order of [ids]. */
export function playersById(all: readonly LivePlayer[], ids: readonly string[]): LivePlayer[] {
	const byId = new Map(all.map((p) => [p.id, p]));
	return ids.flatMap((id) => {
		const p = byId.get(id);
		return p ? [p] : [];
	});
}

/** Whether the athlete's record has them in goal. */
export const isKeeper = (p: LivePlayer) => p.position === "GR";
