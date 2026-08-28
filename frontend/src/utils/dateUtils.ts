/**
 * Returns all weekdays (Mon-Fri) between startDate and endDate inclusive.
 */
export function getWeekdaysInRange(startDate: string, endDate: string): string[] {
	if (!startDate || !endDate) return [];
	const start = new Date(startDate);
	const end = new Date(endDate);
	const days: string[] = [];
	const current = new Date(start);
	while (current <= end) {
		const dow = current.getDay();
		if (dow >= 1 && dow <= 5) {
			days.push(current.toISOString().slice(0, 10));
		}
		current.setDate(current.getDate() + 1);
	}
	return days;
}

/**
 * Returns the ISO week number for a given date string (YYYY-MM-DD).
 */
export function getISOWeekNumber(dateStr: string): number {
	const date = new Date(dateStr);
	const temp = new Date(date.valueOf());
	temp.setDate(temp.getDate() + 3 - ((temp.getDay() + 6) % 7));
	const week1 = new Date(temp.getFullYear(), 0, 4);
	return (
		1 +
		Math.round(((temp.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7)
	);
}

/**
 * Formats a date string (YYYY-MM-DD) into a short localized label (e.g. "seg., 1 de jul.").
 */
export function formatDayShort(dateStr: string): string {
	const date = new Date(dateStr);
	return date.toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" });
}
