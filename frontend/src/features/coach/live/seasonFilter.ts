/** Which games a season's numbers count: all, official, friendlies, or one competition ("C:<id>"). */
export type SeasonFilter = "ALL" | "OFFICIAL" | "FRIENDLY" | `C:${string}`;

interface Filterable {
	official?: boolean;
	competitionId?: string | null;
}

/** The games the filter keeps. A game with no "official" flag counts as official. */
export function filterGames<T extends Filterable>(games: readonly T[], filter: SeasonFilter): T[] {
	if (filter === "ALL") return [...games];
	if (filter === "OFFICIAL") return games.filter((g) => g.official !== false);
	if (filter === "FRIENDLY") return games.filter((g) => g.official === false);
	const id = filter.slice(2);
	return games.filter((g) => g.competitionId === id);
}

const key = (teamId: string) => `adcca.coach.seasonFilter.${teamId}`;

/** The filter last chosen for this team on this device, or all games. */
export function storedFilter(teamId: string): SeasonFilter {
	try {
		const value = localStorage.getItem(key(teamId));
		if (value === "OFFICIAL" || value === "FRIENDLY" || value?.startsWith("C:"))
			return value as SeasonFilter;
	} catch {
		// Private mode or no storage: all games.
	}
	return "ALL";
}

export function storeFilter(teamId: string, filter: SeasonFilter) {
	try {
		if (filter === "ALL") localStorage.removeItem(key(teamId));
		else localStorage.setItem(key(teamId), filter);
	} catch {
		// Not remembered: it still applies now.
	}
}
