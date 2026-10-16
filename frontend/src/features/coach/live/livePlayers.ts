import type { CallUpPlayer } from "@/api/coachGames";

/** A player as the live screens show them. */
export interface LivePlayer {
	id: string;
	name: string;
	jerseyNumber: number | null;
}

export const toLivePlayers = (called: readonly CallUpPlayer[]): LivePlayer[] =>
	called
		.filter((p) => p.called)
		.map((p) => ({ id: p.athleteId, name: p.name, jerseyNumber: p.jerseyNumber }))
		.sort(
			(a, b) =>
				(a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999) || a.name.localeCompare(b.name, "pt"),
		);

export const playerLabel = (p: LivePlayer) =>
	p.jerseyNumber == null ? p.name : `${p.jerseyNumber} · ${p.name}`;

/** Looks players up by id, in the order of [ids]. */
export function playersById(all: readonly LivePlayer[], ids: readonly string[]): LivePlayer[] {
	const byId = new Map(all.map((p) => [p.id, p]));
	return ids.flatMap((id) => {
		const p = byId.get(id);
		return p ? [p] : [];
	});
}
