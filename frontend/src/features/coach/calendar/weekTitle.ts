import { formatDayMonth } from "@/utils/dateUtils";
import { monthKey, weekDays } from "./calendarDates";

/** "14 a 20 de dezembro", or "28 de dezembro a 3 de janeiro" across two months. */
export function weekTitle(date: string): string {
	const days = weekDays(date);
	const first = days[0] ?? date;
	const last = days[6] ?? date;
	const from =
		monthKey(first) === monthKey(last) ? String(Number(first.slice(8))) : formatDayMonth(first);
	return `${from} a ${formatDayMonth(last)}`;
}
