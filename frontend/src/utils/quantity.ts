/**
 * A typed quantity as a whole number in [0, max]. The input's min/max/step attributes only guide
 * the spinner: typed text such as "1.5", "-3" or "500" reaches onChange as is.
 */
export function toQuantity(value: string, max: number): number {
	const n = Math.trunc(Number(value));
	if (!Number.isFinite(n)) return 0;
	return Math.min(max, Math.max(0, n));
}
