/**
 * Compact birth-year ranges for an activity: [2015] -> "2015", [2014, 2015, 2016] -> "2014-2016",
 * [2010, 2011, 2014] -> "2010-2011, 2014".
 */
export function formatBirthYears(years: readonly number[]): string {
	const sorted = [...new Set(years)].sort((a, b) => a - b);
	const ranges: string[] = [];
	let start: number | undefined;
	let end: number | undefined;

	for (const year of sorted) {
		if (end !== undefined && year === end + 1) {
			end = year;
			continue;
		}
		if (start !== undefined) ranges.push(start === end ? `${start}` : `${start}-${end}`);
		start = year;
		end = year;
	}
	if (start !== undefined) ranges.push(start === end ? `${start}` : `${start}-${end}`);

	return ranges.join(", ");
}
