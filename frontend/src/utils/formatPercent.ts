/** A percentage without trailing zero decimals: 20.00 -> "20", 12.50 -> "12.5". */
export function formatPercent(value: number): string {
	return Number(value).toString();
}
