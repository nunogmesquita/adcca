import { addDays, addMonths, monthKey, monthStart, weekKey } from "./calendarDates";

interface PeriodInView {
	/** The day whose week or month is in view. */
	readonly focus: string;
	readonly today: string;
	readonly setFocus: (day: string) => void;
}

/** What the arrows around a week do, and the way back to today while it is not in view. */
export function weekSteps({ focus, today, setFocus }: PeriodInView) {
	return {
		onPrevious: () => setFocus(addDays(focus, -7)),
		onNext: () => setFocus(addDays(focus, 7)),
		onToday: weekKey(focus) === weekKey(today) ? undefined : () => setFocus(today),
	};
}

/** The same for a month, which opens on its first day. */
export function monthSteps({ focus, today, setFocus }: PeriodInView) {
	const month = monthKey(focus);
	return {
		onPrevious: () => setFocus(monthStart(addMonths(month, -1))),
		onNext: () => setFocus(monthStart(addMonths(month, 1))),
		onToday: month === monthKey(today) ? undefined : () => setFocus(today),
	};
}
