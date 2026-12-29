import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { Icon } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { lisbonParts, weekDays } from "../calendar/calendarDates";
import { blackoutsOn } from "./CalendarAgenda";
import { EventChip } from "./EventChip";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

interface CalendarWeekProps {
	/** Any day of the week to show. */
	readonly date: string;
	readonly today: string;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly onSelectEvent: (event: TeamEvent) => void;
	readonly onAddEvent: (date: string) => void;
}

/** The microcycle: seven days, each with its events. Side by side on a laptop, stacked below that. */
export function CalendarWeek({
	date,
	today,
	events,
	blackouts,
	onSelectEvent,
	onAddEvent,
}: CalendarWeekProps) {
	const readOnly = useReadOnly();
	return (
		<ol className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-7">
			{weekDays(date).map((day, index) => {
				const dayEvents = events.filter((e) => lisbonParts(e.startsAt).date === day);
				const off = blackoutsOn(blackouts, day);
				const isToday = day === today;
				return (
					<li
						key={day}
						className={`flex min-h-32 min-w-0 flex-col rounded-xl border bg-surface p-3 ${isToday ? "border-primary" : "border-border"}`}
					>
						<header className="mb-2 flex items-baseline justify-between gap-2">
							<h3 className="text-sm font-semibold text-on-surface">
								{WEEKDAYS[index]}
								<span
									className={`ml-1.5 font-display text-xl ${isToday ? "text-primary" : "text-text-light"}`}
								>
									{Number(day.slice(8))}
								</span>
							</h3>
							{!readOnly && (
								<button
									type="button"
									onClick={() => onAddEvent(day)}
									aria-label={`${t("coach.calendar.addEvent")}: ${day}`}
									className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-text-muted transition hover:text-primary"
								>
									<Icon name="add" />
								</button>
							)}
						</header>
						{off.map((b) => (
							<p
								key={b.id}
								className="mb-1.5 rounded bg-status-warning-bg px-2 py-1 text-[11px] text-status-warning-text"
							>
								{b.name}
							</p>
						))}
						{dayEvents.length === 0 && !readOnly && (
							<button
								type="button"
								onClick={() => onAddEvent(day)}
								aria-label={t("coach.yearPlan.addEventOn", { day: dayTitle(day) })}
								className="min-h-11 flex-1 cursor-pointer transition hover:bg-bg-light"
							/>
						)}
						<ul className="space-y-1.5">
							{dayEvents.map((event) => (
								<li key={event.id}>
									<EventChip event={event} onSelect={onSelectEvent} />
								</li>
							))}
						</ul>
					</li>
				);
			})}
		</ol>
	);
}
