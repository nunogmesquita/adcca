/**
 * Places still free in an edition, or null when it has no limit. Never negative: an admin can
 * lower the capacity below the places already confirmed.
 */
export function spotsLeft(maxCapacity: number | null | undefined, taken: number): number | null {
	if (maxCapacity == null) return null;
	return Math.max(0, maxCapacity - taken);
}
