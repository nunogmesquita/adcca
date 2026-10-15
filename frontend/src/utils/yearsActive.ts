/** Year the association was founded. */
export const FOUNDING_YEAR = 2011;

/**
 * Whole years since the association was founded, counted by calendar year.
 * In 2026 -> 15.
 */
export function yearsActive(now: Date = new Date()): number {
	return now.getFullYear() - FOUNDING_YEAR;
}
