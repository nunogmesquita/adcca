/** Lower case without accents or extra spaces, as the server compares club names. */
export function clubKey(name: string): string {
	return name
		.normalize("NFD")
		.replace(/\p{M}+/gu, "")
		.trim()
		.replace(/\s+/g, " ")
		.toLowerCase();
}

/** The clubs whose name contains the query, ignoring case and accents. */
export function matchClubs<T extends { name: string }>(
	clubs: readonly T[],
	query: string,
	limit = 8,
): T[] {
	const needle = clubKey(query);
	if (needle === "") return clubs.slice(0, limit);
	return clubs.filter((c) => clubKey(c.name).includes(needle)).slice(0, limit);
}

/** Whether a club with exactly this name (ignoring case and accents) is already in the list. */
export function hasClub(clubs: readonly { name: string }[], name: string): boolean {
	const key = clubKey(name);
	return key !== "" && clubs.some((c) => clubKey(c.name) === key);
}

/** "G.D. Fontelo" and "GD Fontelo": the same letters once spaces and punctuation go. */
const compact = (name: string) => clubKey(name).replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Clubs that look like the same club typed twice, as [kept, duplicate] pairs: the one with more
 * games is the one to keep.
 */
export function duplicatePairs<T extends { name: string; games: number }>(
	clubs: readonly T[],
): [T, T][] {
	const groups = new Map<string, T[]>();
	for (const club of clubs) {
		const key = compact(club.name);
		groups.set(key, [...(groups.get(key) ?? []), club]);
	}
	return [...groups.values()]
		.filter((group) => group.length > 1)
		.flatMap((group) => {
			const [kept, ...rest] = [...group].sort((a, b) => b.games - a.games);
			return rest.map((dup) => [kept, dup] as [T, T]);
		});
}
