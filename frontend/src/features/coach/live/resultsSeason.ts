import type { SeasonGameResult } from "@/api/coachGameExtras";

export interface ResultsTotals {
	/** Games with a result. */
	games: number;
	wins: number;
	losses: number;
	setsWon: number;
	setsLost: number;
	pointsFor: number;
	pointsAgainst: number;
}

export interface ResultsPlayer {
	athleteId: string;
	calledUp: number;
	played: number;
}

/**
 * A volleyball season from the typed results: the record and the sets and points each way, and how
 * often each player was called up and played. Games still without a result count for call-ups only.
 */
export function resultsSeasonOf(games: readonly SeasonGameResult[]): {
	totals: ResultsTotals;
	players: ResultsPlayer[];
} {
	const totals: ResultsTotals = {
		games: 0,
		wins: 0,
		losses: 0,
		setsWon: 0,
		setsLost: 0,
		pointsFor: 0,
		pointsAgainst: 0,
	};
	const players = new Map<string, ResultsPlayer>();
	for (const game of games) {
		const { goalsFor, goalsAgainst, sets } = game.result;
		if (goalsFor != null && goalsAgainst != null) {
			totals.games += 1;
			if (goalsFor > goalsAgainst) totals.wins += 1;
			else totals.losses += 1;
			totals.setsWon += goalsFor;
			totals.setsLost += goalsAgainst;
			for (const set of sets ?? []) {
				totals.pointsFor += set.pointsFor;
				totals.pointsAgainst += set.pointsAgainst;
			}
		}
		for (const id of game.calledUp) {
			const player = players.get(id) ?? { athleteId: id, calledUp: 0, played: 0 };
			player.calledUp += 1;
			if (game.played.includes(id)) player.played += 1;
			players.set(id, player);
		}
	}
	return {
		totals,
		players: [...players.values()].sort((a, b) => b.played - a.played || b.calledUp - a.calledUp),
	};
}
