/**
 * The camps take children from 6 (1.º ano) to 13 (7.º ano). The backend rule is
 * `CampEligibility.feriasAge`, which checks every submit; change both together.
 */
export const FERIAS_MIN_AGE = 6;
export const FERIAS_MAX_AGE = 13;

/**
 * Whether a child born on [birthDate] may join an edition starting on [editionStart] (ISO dates):
 * the age counts as the one they turn in the edition's year, so turning 6 on 31 December is enough.
 */
export function isFeriasAge(birthDate: string, editionStart: string): boolean {
	const age = Number(editionStart.slice(0, 4)) - Number(birthDate.slice(0, 4));
	return age >= FERIAS_MIN_AGE && age <= FERIAS_MAX_AGE;
}
