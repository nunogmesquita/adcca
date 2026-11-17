/** 2026 for "2026/2027"; null for a name that is not a season. */
function startYear(name: string): number | null {
	const match = /^(\d{4})\/(\d{4})$/.exec(name);
	if (!match) return null;
	const first = Number(match[1]);
	return Number(match[2]) === first + 1 ? first : null;
}

const AUGUST = 7;

/**
 * The only season the admin can create: the one after the latest, which it also copies from.
 * Before any season exists, the one running today (August to July).
 */
export function nextSeason(
	seasonNames: readonly string[],
	today: Date = new Date(),
): { name: string; previous: string | null } {
	const years = seasonNames.map(startYear).filter((y): y is number => y !== null);
	if (years.length === 0) {
		const y = today.getMonth() >= AUGUST ? today.getFullYear() : today.getFullYear() - 1;
		return { name: `${y}/${y + 1}`, previous: null };
	}
	const latest = Math.max(...years);
	return { name: `${latest + 1}/${latest + 2}`, previous: `${latest}/${latest + 1}` };
}
