/**
 * Dates without a time ("YYYY-MM-DD": birth dates, edition days) are calendar dates. `new Date(iso)`
 * reads them as UTC midnight and `toISOString()` writes the UTC date, so in any timezone behind UTC
 * (a parent in Brazil) every such date shows a day early, and in Lisbon summer time "today" is
 * yesterday until 01:00. These helpers keep calendar dates in local time.
 */

/** "YYYY-MM-DD" as local midnight of that calendar day. */
export function parseLocalDate(iso: string): Date {
	const [year = 0, month = 1, day = 1] = iso.slice(0, 10).split("-").map(Number);
	return new Date(year, month - 1, day);
}

/** The local calendar date of [date] as "YYYY-MM-DD". */
export function toIsoDate(date: Date): string {
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${month}-${day}`;
}

/** Today's local calendar date as "YYYY-MM-DD". */
export function todayIso(): string {
	return toIsoDate(new Date());
}

/** Age in whole years on [referenceDate] (default today) of someone born on [birthDate]. */
export function ageAt(birthDate: string, referenceDate: Date = new Date()): number {
	const birth = parseLocalDate(birthDate);
	let age = referenceDate.getFullYear() - birth.getFullYear();
	const birthdayPassed =
		referenceDate.getMonth() > birth.getMonth() ||
		(referenceDate.getMonth() === birth.getMonth() && referenceDate.getDate() >= birth.getDate());
	if (!birthdayPassed) age--;
	return age;
}

/** A day for a day picker, e.g. "seg., 6 jul.". */
export function formatDayLabel(dateStr: string): string {
	const date = parseLocalDate(dateStr);
	const weekday = date.toLocaleDateString("pt-PT", { weekday: "short" });
	const month = date.toLocaleDateString("pt-PT", { month: "short" });
	return `${weekday}, ${date.getDate()} ${month}`;
}

/** A "YYYY-MM-DD" date for display, e.g. "25/07/2019". */
export function formatDate(iso: string): string {
	return parseLocalDate(iso).toLocaleDateString("pt-PT");
}

/**
 * Returns all weekdays (Mon-Fri) between startDate and endDate inclusive.
 */
export function getWeekdaysInRange(startDate: string, endDate: string): string[] {
	if (!startDate || !endDate) return [];
	const end = parseLocalDate(endDate);
	const days: string[] = [];
	const current = parseLocalDate(startDate);
	while (current <= end) {
		const dow = current.getDay();
		if (dow >= 1 && dow <= 5) {
			days.push(toIsoDate(current));
		}
		current.setDate(current.getDate() + 1);
	}
	return days;
}

/**
 * Returns the ISO week number for a given date string (YYYY-MM-DD).
 */
export function getISOWeekNumber(dateStr: string): number {
	const date = parseLocalDate(dateStr);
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
	const date = parseLocalDate(dateStr);
	return date.toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" });
}

/**
 * Bounds for every date input. With a four-digit upper bound the browser stops the year at four
 * digits, instead of accepting up to six (275760).
 */
export const DATE_INPUT_MIN = "1900-01-01";
export const DATE_INPUT_MAX = "9999-12-31";
