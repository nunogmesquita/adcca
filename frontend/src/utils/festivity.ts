import { parseLocalDate, toIsoDate } from "./dateUtils";

/** The festive seasons the signed-in pages dress up for. */
export type Festivity = "natal" | "pascoa";

/** `?festa=` values: a festivity, or "nenhuma" to see the plain pages during one. */
export const FESTIVITY_PARAM = "festa";
export const NO_FESTIVITY_VALUE = "nenhuma";

/** Days around Easter Sunday that count as Páscoa: three weeks before, one week after. */
const EASTER_DAYS_BEFORE = 21;
const EASTER_DAYS_AFTER = 7;

/**
 * Easter Sunday of [year] as a local date (Meeus/Jones/Butcher), the same algorithm as the
 * backend's `PortugueseHolidays.easter`.
 */
export function easterSunday(year: number): Date {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = ((h + l - 7 * m + 114) % 31) + 1;
	return new Date(year, month - 1, day);
}

function addDays(date: Date, days: number): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * The festivity on [date], if any. Natal runs 1 Dec – 6 Jan (Dia de Reis); Páscoa runs from
 * three weeks before Easter Sunday to a week after it.
 */
export function festivityOn(date: Date): Festivity | null {
	const month = date.getMonth();
	if (month === 11 || (month === 0 && date.getDate() <= 6)) return "natal";
	const day = toIsoDate(date);
	const easter = easterSunday(date.getFullYear());
	const from = toIsoDate(addDays(easter, -EASTER_DAYS_BEFORE));
	const to = toIsoDate(addDays(easter, EASTER_DAYS_AFTER));
	return day >= from && day <= to ? "pascoa" : null;
}

/**
 * The festivity a `?festa=` value forces: a festivity, null for "nenhuma", or undefined when the
 * value is missing or unknown (then the date decides).
 */
export function parseFestivityOverride(value: string | null): Festivity | null | undefined {
	if (value === "natal" || value === "pascoa") return value;
	if (value === NO_FESTIVITY_VALUE) return null;
	return undefined;
}

/** The festivity for "YYYY-MM-DD" [iso]; for tests and callers that hold a calendar date. */
export function festivityOnIso(iso: string): Festivity | null {
	return festivityOn(parseLocalDate(iso));
}
