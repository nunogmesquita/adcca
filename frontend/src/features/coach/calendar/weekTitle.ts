import { monthKey, weekDays } from "./calendarDates";

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const dayMonth = new Intl.DateTimeFormat("pt-PT", {
	day: "numeric",
	month: "long",
	timeZone: "UTC",
});

/** "14 a 20 de dezembro", or "28 de dezembro a 3 de janeiro" across two months. */
export function weekTitle(date: string): string {
	const days = weekDays(date);
	const first = days[0] ?? date;
	const last = days[6] ?? date;
	const from =
		monthKey(first) === monthKey(last)
			? String(Number(first.slice(8)))
			: dayMonth.format(asDate(first));
	return `${from} a ${dayMonth.format(asDate(last))}`;
}
