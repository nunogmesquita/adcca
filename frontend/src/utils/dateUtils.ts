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

/** Tomorrow's local calendar date as "YYYY-MM-DD". */
export function tomorrowIso(): string {
	const date = new Date();
	date.setDate(date.getDate() + 1);
	return toIsoDate(date);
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

/** An instant ("…Z" or "…+01:00"), as opposed to a calendar date or a local date-time. */
const INSTANT = /T.*(?:Z|[+-]\d{2}:?\d{2})$/i;

const LISBON_DATE = new Intl.DateTimeFormat("pt-PT", {
	timeZone: "Europe/Lisbon",
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
});
const LISBON_TIME = new Intl.DateTimeFormat("pt-PT", {
	timeZone: "Europe/Lisbon",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

/**
 * The one date format of the app, "25/07/2019". A calendar date ("2019-07-25") or a local
 * date-time is shown as written; an instant (a timestamp with "Z") is shown as the club's day, in
 * Lisbon. Empty input gives `empty` ("" by default; pass "—" for a table cell).
 */
export function formatDate(value: string | null | undefined, empty = ""): string {
	if (!value) return empty;
	if (INSTANT.test(value)) {
		const instant = new Date(value);
		if (!Number.isNaN(instant.getTime())) return LISBON_DATE.format(instant);
	}
	const [year, month, day] = value.slice(0, 10).split("-");
	if (!day) return value;
	return `${day}/${month}/${year}`;
}

/** "25/07/2019 14:30", by the same rules as formatDate. */
export function formatDateTime(value: string | null | undefined, empty = ""): string {
	if (!value) return empty;
	if (INSTANT.test(value)) {
		const instant = new Date(value);
		if (!Number.isNaN(instant.getTime())) {
			return `${LISBON_DATE.format(instant)} ${LISBON_TIME.format(instant)}`;
		}
	}
	const date = formatDate(value);
	const time = value.length >= 16 ? value.slice(11, 16) : "";
	return time ? `${date} ${time}` : date;
}

const MONTHS_SHORT = [
	"Jan",
	"Fev",
	"Mar",
	"Abr",
	"Mai",
	"Jun",
	"Jul",
	"Ago",
	"Set",
	"Out",
	"Nov",
	"Dez",
];
const MONTHS_LONG = [
	"janeiro",
	"fevereiro",
	"março",
	"abril",
	"maio",
	"junho",
	"julho",
	"agosto",
	"setembro",
	"outubro",
	"novembro",
	"dezembro",
];

/** A "YYYY-MM" month: "Nov 2026" (short, for lists) or "novembro" (long, in a sentence). */
export function formatMonth(yearMonth: string, style: "short" | "long" = "short"): string {
	const [year, month] = yearMonth.split("-");
	const index = Number(month) - 1;
	if (style === "long") return MONTHS_LONG[index] ?? yearMonth;
	const name = MONTHS_SHORT[index];
	return name ? `${name} ${year}` : yearMonth;
}

/** "novembro de 2026" for "2026-11". */
export function monthTitle(yearMonth: string): string {
	return `${formatMonth(yearMonth, "long")} de ${yearMonth.slice(0, 4)}`;
}

const LONG_DATE = new Intl.DateTimeFormat("pt-PT", { dateStyle: "long" });

/** A calendar date in words, "4 de dezembro de 2026", as news and letters show it. */
export function formatLongDate(date: string): string {
	return LONG_DATE.format(new Date(`${date.slice(0, 10)}T12:00:00`));
}

const LISBON_DAY_MONTH = {
	long: new Intl.DateTimeFormat("pt-PT", {
		timeZone: "Europe/Lisbon",
		day: "numeric",
		month: "long",
	}),
	short: new Intl.DateTimeFormat("pt-PT", {
		timeZone: "Europe/Lisbon",
		day: "numeric",
		month: "short",
	}),
};

const noonOf = (day: string) => new Date(`${day.slice(0, 10)}T12:00:00Z`);

/**
 * "8 de janeiro", for a date near enough not to need its year. An instant is the club's day. The
 * short one is as the browser writes it: "8/01", or "8 de jan." with the newest language data.
 */
export function formatDayMonth(value: string, style: "long" | "short" = "long"): string {
	return LISBON_DAY_MONTH[style].format(INSTANT.test(value) ? new Date(value) : noonOf(value));
}

const DAY_TITLE = new Intl.DateTimeFormat("pt-PT", {
	weekday: "long",
	day: "numeric",
	month: "long",
	timeZone: "UTC",
});

/** "terça-feira, 13 de outubro" for a "YYYY-MM-DD" day. */
export function dayTitle(day: string): string {
	return DAY_TITLE.format(noonOf(day));
}

/** "Terça-feira, 13 de outubro", for a heading. */
export function dayHeading(day: string): string {
	const title = dayTitle(day);
	return title.charAt(0).toUpperCase() + title.slice(1);
}

/** The last day something can still be used, when it ends at midnight ("2026-12-28T00:00:00Z"). */
export function lastDayBefore(end: string): string {
	return new Date(new Date(end).getTime() - 1).toISOString();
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

/** What an invoice is for: "Férias Desportivas Natal 2026/2027" for a Férias one, else its month. */
export function invoicePeriod(
	invoice: Readonly<{ referenceMonth: string; feriasEdition?: string | null }>,
): string {
	return invoice.feriasEdition
		? `Férias Desportivas ${invoice.feriasEdition}`
		: formatMonth(invoice.referenceMonth);
}
