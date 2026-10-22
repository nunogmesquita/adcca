/** What each sport asks of the people and the roster; sports are named as the sports table has them. */
export const FUTSAL = "Futsal";

/** Coaching licences (TPTD, UEFA) are recorded for futsal coaches only. */
export function hasLicences(sports: readonly string[] | null | undefined): boolean {
	return (sports ?? []).includes(FUTSAL);
}

export const VOLEIBOL = "Voleibol";

/** Only futsal and volleyball players wear numbered shirts. */
export function hasJerseyNumbers(sport: string): boolean {
	return sport === FUTSAL || sport === VOLEIBOL;
}

/** Positions are recorded for futsal players only. */
export function hasPositions(sport: string): boolean {
	return sport === FUTSAL;
}
