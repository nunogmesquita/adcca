import type { CoachKind } from "@/api/coaches";

/** What each sport asks of the people and the roster; sports are named as the sports table has them. */
export const FUTSAL = "Futsal";

/** Coaching licences (TPTD, UEFA) are recorded for futsal coaches only, never for staff. */
export function hasLicences(
	kind: CoachKind,
	sports: readonly string[] | null | undefined,
): boolean {
	return kind === "COACH" && (sports ?? []).includes(FUTSAL);
}

export const VOLEIBOL = "Voleibol";

/** Physical tests, training load and injuries are recorded for futsal and volleyball players only. */
export function recordsPhysicalData(sports: readonly string[]): boolean {
	return sports.includes(FUTSAL) || sports.includes(VOLEIBOL);
}

/** Only futsal and volleyball players wear numbered shirts. */
export function hasJerseyNumbers(sport: string): boolean {
	return sport === FUTSAL || sport === VOLEIBOL;
}

/** Positions are recorded for futsal players only. */
export function hasPositions(sport: string): boolean {
	return sport === FUTSAL;
}
