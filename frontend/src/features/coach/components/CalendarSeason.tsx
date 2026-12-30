import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { formatMonth } from "@/utils/dateUtils";
import { isWeekend, monthDays, monthsBetween } from "../calendar/calendarDates";
import { EVENT_CLASSES } from "../calendar/eventStyle";
import { eventsByDay, mainKind } from "../plan/seasonPlan";
import { blackoutsOn } from "./CalendarAgenda";

interface CalendarSeasonProps {
	/** First and last day of the training period. */
	readonly from: string;
	readonly to: string;
	readonly today: string;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly onSelectDay: (date: string) => void;
}

/**
 * The macrocycle: the whole season at a glance, one row per month and one square per day, coloured
 * by what is on. It scrolls sideways inside its card on a small screen.
 */
export function CalendarSeason({
	from,
	to,
	today,
	events,
	blackouts,
	onSelectDay,
}: CalendarSeasonProps) {
	const readOnly = useReadOnly();
	const byDay = eventsByDay(events);

	return (
		<div className="overflow-x-auto rounded-xl border border-border bg-surface p-3">
			<table className="border-separate border-spacing-y-1 text-xs">
				<tbody>
					{monthsBetween(from, to).map((month) => (
						<tr key={month}>
							<th
								scope="row"
								className="sticky left-0 z-10 bg-surface pr-3 text-start font-medium capitalize text-on-surface"
							>
								{formatMonth(month, "long")}
								<span className="ml-1 font-normal text-text-light">{month.slice(2, 4)}</span>
							</th>
							{monthDays(month).map((day) => {
								const onDay = byDay.get(day) ?? [];
								const kinds = new Set(onDay.map((e) => e.type)).size;
								const kind = mainKind(onDay);
								const off = blackoutsOn(blackouts, day);
								const outside = day < from || day > to;
								let tone = "bg-surface-container";
								if (kind) tone = EVENT_CLASSES[kind];
								else if (off.length > 0) tone = "bg-status-warning-bg";
								else if (isWeekend(day) || outside) tone = "bg-surface-dim";
								return (
									<td key={day} className="p-0 pr-0.5">
										<button
											type="button"
											onClick={() => onSelectDay(day)}
											disabled={readOnly && kinds === 0}
											aria-label={`${day}${kinds > 0 ? `: ${kinds}` : ""}${off.length > 0 ? `, ${off[0]?.name}` : ""}`}
											title={off[0]?.name}
											className={`block h-6 w-6 cursor-pointer rounded-sm disabled:cursor-default transition hover:ring-2 hover:ring-primary/50 ${tone} ${day === today ? "ring-2 ring-primary" : ""}`}
										/>
									</td>
								);
							})}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
