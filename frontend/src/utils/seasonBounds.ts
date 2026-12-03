/**
 * 1 August to 31 July of a season named "2026/2027"; null for anything else. The backend's
 * SeasonDateWindow is the same rule: keep the two in step.
 */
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

/** The season a yyyy-mm-dd date falls in ("2026/2027"); it turns over on 1 August. */
export function seasonOfDate(date: string): string {
	const [year, month] = date.split("-").map(Number) as [number, number];
	const start = month >= 8 ? year : year - 1;
	return `${start}/${start + 1}`;
}
