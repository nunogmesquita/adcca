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
