import { weekdayIndex } from "../calendar/calendarDates";

export const WEEKDAYS_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

/** A day as "Sex" over a big "18", at the start of a row. */
export function DayNumber({ day, today = false }: Readonly<{ day: string; today?: boolean }>) {
	return (
		<span className="w-9 shrink-0 text-center text-on-surface-variant">
			<span className="block text-xs">{WEEKDAYS_SHORT[weekdayIndex(day)]}</span>
			<span
				className={`block font-display text-2xl font-extrabold leading-none ${today ? "text-primary" : "text-on-surface"}`}
			>
				{Number(day.slice(8))}
			</span>
		</span>
	);
}
