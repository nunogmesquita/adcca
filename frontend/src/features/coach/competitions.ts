import type { TeamCompetition } from "@/api/coachTeams";

/** "Campeonato Distrital · Fase de Campeão", as games and pages show it. */
export function competitionLabel(c: { name: string; phase: string | null }): string {
	return c.phase ? `${c.name} · ${c.phase}` : c.name;
}

/** What a game says about the competition it belongs to. */
interface GameRef {
	startsAt: string;
	game?: { official: boolean; competitionId: string | null } | null;
}

/**
 * The entry a new official game starts on: the one of the team's latest official game that has
 * one, otherwise the first entry; empty when the team has none.
 */
export function defaultCompetitionId(
	competitions: readonly TeamCompetition[],
	events: readonly GameRef[],
): string {
	const ids = new Set(competitions.map((c) => c.id));
	const latest = [...events]
		.filter((e) => e.game?.official && e.game.competitionId && ids.has(e.game.competitionId))
		.sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0];
	return latest?.game?.competitionId ?? competitions[0]?.id ?? "";
}

/** The results page for a game: its own entry's, else the latest entry that has one. */
export function resultsLinkFor(
	competitions: readonly TeamCompetition[],
	competitionId: string | null,
): string | null {
	const own = competitions.find((c) => c.id === competitionId)?.resultsUrl;
	return own ?? [...competitions].reverse().find((c) => c.resultsUrl)?.resultsUrl ?? null;
}

/** The league's latest phase: what the season's documents name the team's competition by. */
export function latestLeague(competitions: readonly TeamCompetition[]): TeamCompetition | null {
	return [...competitions].reverse().find((c) => c.kind === "LEAGUE") ?? null;
}
