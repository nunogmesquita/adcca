/** The camps take children from 6 (1.º ano) to 13 (7.º ano), as the backend checks on submit. */
export const FERIAS_MIN_AGE = 6;
export const FERIAS_MAX_AGE = 13;

/** Whole years from [birthDate] to [onDate], both ISO dates (like Java's Period.between). */
export function ageOn(birthDate: string, onDate: string): number {
	const [by = 0, bm = 0, bd = 0] = birthDate.split("-").map(Number);
	const [y = 0, m = 0, d = 0] = onDate.split("-").map(Number);
	const hadBirthday = m > bm || (m === bm && d >= bd);
	return y - by - (hadBirthday ? 0 : 1);
}

/** Whether a child born on [birthDate] may join an edition starting on [editionStart]. */
export function isFeriasAge(birthDate: string, editionStart: string): boolean {
	const age = ageOn(birthDate, editionStart);
	return age >= FERIAS_MIN_AGE && age <= FERIAS_MAX_AGE;
}
