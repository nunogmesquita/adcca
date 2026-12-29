/**
 * Calendar helpers. Days are "YYYY-MM-DD" strings and are computed with UTC arithmetic, so the
 * browser's time zone never shifts a day. Event instants are shown and entered in Lisbon time,
 * whatever zone the coach's device is in.
 */

const LISBON = "Europe/Lisbon";
const DAY_MS = 86_400_000;

const lisbonFormat = new Intl.DateTimeFormat("en-GB", {
	timeZone: LISBON,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

function partsOf(ms: number): Record<string, string> {
	return Object.fromEntries(lisbonFormat.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
}

/** The Lisbon calendar day and clock time of an instant (an ISO string such as "2026-10-13T17:00:00Z"). */
export function lisbonParts(instant: string): { date: string; time: string } {
	const p = partsOf(new Date(instant).getTime());
	return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** "18h30" from "18:30", as the plan and its sheets write a time. */
export const hourText = (time: string) => time.replace(":", "h");

/** Minutes Lisbon is ahead of UTC at the given instant (60 in summer time, 0 in winter). */
function lisbonOffsetMinutes(ms: number): number {
	const p = partsOf(ms);
	const asUtc = Date.UTC(
		Number(p.year),
		Number(p.month) - 1,
		Number(p.day),
		Number(p.hour),
		Number(p.minute),
	);
	return Math.round((asUtc - ms) / 60_000);
}

/** The instant (ISO, UTC) at which Lisbon's clock reads [time] on [date]. */
export function lisbonInstant(date: string, time: string): string {
	const [y = 0, mo = 1, d = 1] = date.split("-").map(Number);
	const [h = 0, mi = 0] = time.split(":").map(Number);
	const wall = Date.UTC(y, mo - 1, d, h, mi);
	let ms = wall - lisbonOffsetMinutes(wall) * 60_000;
	ms = wall - lisbonOffsetMinutes(ms) * 60_000;
	return new Date(ms).toISOString();
}

function toMs(date: string): number {
	const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
	return Date.UTC(y, m - 1, d);
}

function fromMs(ms: number): string {
	const d = new Date(ms);
	return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function addDays(date: string, days: number): string {
	return fromMs(toMs(date) + days * DAY_MS);
}

/** 0 for Monday … 6 for Sunday. */
export function weekdayIndex(date: string): number {
	return (new Date(toMs(date)).getUTCDay() + 6) % 7;
}

export function startOfWeek(date: string): string {
	return addDays(date, -weekdayIndex(date));
}

/** The seven days of the week (Monday first) containing [date]. */
export function weekDays(date: string): string[] {
	const monday = startOfWeek(date);
	return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export const monthKey = (date: string) => date.slice(0, 7);

export function monthStart(key: string): string {
	return `${key}-01`;
}

export function addMonths(key: string, months: number): string {
	const [y = 0, m = 1] = key.split("-").map(Number);
	const index = y * 12 + (m - 1) + months;
	return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

export function monthEnd(key: string): string {
	return addDays(monthStart(addMonths(key, 1)), -1);
}

/** The month as full weeks (Monday first), including the days of the neighbouring months. */
export function monthGrid(key: string): string[][] {
	const first = startOfWeek(monthStart(key));
	const last = startOfWeek(monthEnd(key));
	const weeks: string[][] = [];
	for (let monday = first; monday <= last; monday = addDays(monday, 7)) {
		weeks.push(weekDays(monday));
	}
	return weeks;
}

/** The month's days, "2026-09-01" to its last. */
export function monthDays(key: string): string[] {
	const last = Number(monthEnd(key).slice(8));
	return Array.from({ length: last }, (_, i) => `${key}-${String(i + 1).padStart(2, "0")}`);
}

/** The weeks of a month's [days], Monday to Sunday, cut at its edges, as day indexes. */
export function monthWeeks(days: readonly string[]) {
	const weeks: { from: number; to: number; monday: string }[] = [];
	days.forEach((day, index) => {
		const last = weeks.at(-1);
		if (last && weekdayIndex(day) !== 0) last.to = index;
		else weeks.push({ from: index, to: index, monday: startOfWeek(day) });
	});
	return weeks;
}

/** ISO week key such as "2026-W42" (the week belongs to the year of its Thursday). */
export function weekKey(date: string): string {
	const thursday = addDays(startOfWeek(date), 3);
	const year = Number(thursday.slice(0, 4));
	const week = Math.floor((toMs(thursday) - toMs(`${year}-01-01`)) / DAY_MS / 7) + 1;
	return `${year}-W${String(week).padStart(2, "0")}`;
}

/** Month keys from the month of [start] to the month of [end], inclusive. */
export function monthsBetween(start: string, end: string): string[] {
	const keys: string[] = [];
	for (let key = monthKey(start); key <= monthKey(end); key = addMonths(key, 1)) keys.push(key);
	return keys;
}

export const isWeekend = (date: string) => weekdayIndex(date) >= 5;
