/** Portuguese order: an accent does not move a name away from its letter. */
export const byPt = (a: string, b: string): number => a.localeCompare(b, "pt");

/** People, teams, items: whatever has a name, by it. */
export const byName = (a: { name: string }, b: { name: string }): number => byPt(a.name, b.name);

/** Each value once, in order. */
export const distinct = (values: Iterable<string>): string[] => [...new Set(values)].sort(byPt);

/** What a filter offers: each value once, in order, as the options of a select. */
export const optionsOf = (values: Iterable<string>): { value: string; label: string }[] =>
	distinct(values).map((value) => ({ value, label: value }));
