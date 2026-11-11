import type { CoachKind } from "@/api/coaches";
import type { DocumentType } from "@/api/documents";

/** What each sport asks of the people and the roster; sports are named as the sports table has them. */
export const FUTSAL = "Futsal";

/** Licences (TPTD, UEFA, Declaração de Vínculo) are for futsal coaches only, never for staff. */
export function hasLicences(
	kind: CoachKind,
	sports: readonly string[] | null | undefined,
): boolean {
	return kind === "COACH" && (sports ?? []).includes(FUTSAL);
}

/** The sports whose coaches must hand in a criminal record (Registo Criminal). */
export function needsCriminalRecord(
	kind: CoachKind,
	sports: readonly string[] | null | undefined,
	securityManager: boolean | null | undefined,
): boolean {
	if (securityManager) return true;
	return kind === "COACH" && (sports ?? []).some((s) => s === FUTSAL || s === VOLEIBOL);
}

/** Whether the person holds the Fisioterapeuta role, which asks for a Cédula Profissional. */
export function isPhysio(roles: readonly { function: string }[] | null | undefined): boolean {
	return (roles ?? []).some((r) => r.function === "FISIOTERAPEUTA");
}

/** The documents that only people with licences have; losing them deletes these. */
export const LICENCE_DOCUMENTS: ReadonlySet<DocumentType> = new Set<DocumentType>([
	"TPTD_CERTIFICATE",
	"UEFA_LICENSE",
	"LINK_DECLARATION",
]);

/** The document only a Fisioterapeuta has. */
export const PHYSIO_DOCUMENTS: ReadonlySet<DocumentType> = new Set<DocumentType>([
	"PHYSIO_LICENCE",
]);

/** The documents only a Gestor de Segurança has; losing the role deletes these. */
export const SECURITY_DOCUMENTS: ReadonlySet<DocumentType> = new Set<DocumentType>([
	"SBV_DIPLOMA",
	"SECURITY_COURSE",
]);

export const VOLEIBOL = "Voleibol";

/** Physical tests, training load and injuries are recorded for futsal and volleyball players only. */
export function recordsPhysicalData(sports: readonly string[]): boolean {
	return sports.includes(FUTSAL) || sports.includes(VOLEIBOL);
}

/** Only futsal and volleyball players wear numbered shirts. */
export function hasJerseyNumbers(sport: string): boolean {
	return sport === FUTSAL || sport === VOLEIBOL;
}

/** The sports whose coaches get the whole portal (planning, games, physical data); the rest get attendance only. */
export function hasFullCoachFeatures(sport: string): boolean {
	return sport === FUTSAL || sport === VOLEIBOL;
}

/**
 * The sports a coach works in: those of their teams this season, or the ones they declared in their
 * profile while they have no team yet.
 */
export function coachSports(
	profile: { sports: readonly string[]; teamSports?: readonly string[] } | null | undefined,
): readonly string[] {
	if (!profile) return [];
	return profile.teamSports?.length ? profile.teamSports : (profile.sports ?? []);
}

/**
 * A coach who trains only sports without the whole portal gets the lean one. A coach with no sport
 * yet, or with any full-feature sport among several, keeps everything.
 */
export function coachIsSimple(sports: readonly string[] | null | undefined): boolean {
	const own = sports ?? [];
	return own.length > 0 && !own.some(hasFullCoachFeatures);
}
