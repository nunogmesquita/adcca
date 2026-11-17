/** 1 August to 31 July of a season named "2026/2027"; null for anything else. */
export function seasonBounds(season: string): { from: string; to: string } | null {
	const match = /^(\d{4})\/(\d{4})$/.exec(season);
	if (!match) return null;
	return { from: `${match[1]}-08-01`, to: `${match[2]}-07-31` };
}

/** Whether a yyyy-mm-dd date falls in the season; true when the season has no dates. */
export function inSeason(date: string, season: string): boolean {
	const bounds = seasonBounds(season);
	return !bounds || (date >= bounds.from && date <= bounds.to);
}
