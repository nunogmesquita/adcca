import { useState } from "react";
import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { Icon } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { lisbonParts, monthGrid } from "../calendar/calendarDates";
import { eventClasses, eventLabel } from "../calendar/eventStyle";
import { blackoutsOn, CalendarAgenda } from "./CalendarAgenda";

const HEADERS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const CHIPS_PER_CELL = 3;

interface CalendarMonthProps {
	/** "YYYY-MM". */
	readonly month: string;
	readonly today: string;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly onSelectEvent: (event: TeamEvent) => void;
	readonly onAddEvent: (date: string) => void;
}

/**
 * The mesocycle: a month in weeks. Cells list the day's events on a wide screen and show dots on a
 * phone; either way, picking a day lists its events underneath with a way to add one. A day with none opens a new event.
 */
export function CalendarMonth({
	month,
	today,
	events,
	blackouts,
	onSelectEvent,
	onAddEvent,
}: CalendarMonthProps) {
	const readOnly = useReadOnly();
	const [picked, setPicked] = useState<string | null>(null);
	const selected = picked?.startsWith(month) ? picked : null;
	const byDay = new Map<string, TeamEvent[]>();
	for (const event of events) {
		const day = lisbonParts(event.startsAt).date;
		byDay.set(day, [...(byDay.get(day) ?? []), event]);
	}

	return (
		<div className="space-y-4">
			<div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-border bg-border text-xs">
				{HEADERS.map((h) => (
					<div key={h} className="bg-surface-dim px-1 py-2 text-center font-medium text-text-light">
						{h}
					</div>
				))}
				{monthGrid(month)
					.flat()
					.map((day) => {
						const dayEvents = byDay.get(day) ?? [];
						const off = blackoutsOn(blackouts, day);
						const inMonth = day.startsWith(month);
						return (
							<button
								key={day}
								type="button"
								onClick={() => {
									setPicked(day);
									if (dayEvents.length === 0 && !readOnly) onAddEvent(day);
								}}
								aria-label={`${day}: ${t("coach.calendar.eventCount", { count: String(dayEvents.length) })}`}
								aria-pressed={selected === day}
								title={off.map((b) => b.name).join(", ") || undefined}
								className={`flex min-h-16 cursor-pointer flex-col items-stretch gap-1 p-1 text-start transition md:min-h-28 ${
									inMonth ? "bg-surface" : "bg-surface-dim text-text-muted"
								} ${off.length > 0 ? "bg-status-warning-bg/40" : ""} ${selected === day ? "outline-2 -outline-offset-2 outline-primary" : ""}`}
							>
								<span
									className={`self-start rounded-full px-1.5 text-[11px] font-medium ${day === today ? "bg-primary text-white" : ""}`}
								>
									{Number(day.slice(8))}
								</span>
								<span className="hidden flex-col gap-0.5 md:flex">
									{dayEvents.slice(0, CHIPS_PER_CELL).map((e) => (
										<span
											key={e.id}
											className={`truncate rounded px-1 py-0.5 text-[11px] ${eventClasses(e)}`}
										>
											{lisbonParts(e.startsAt).time} {eventLabel(e)}
										</span>
									))}
									{dayEvents.length > CHIPS_PER_CELL && (
										<span className="text-[11px] text-text-light">
											+{dayEvents.length - CHIPS_PER_CELL}
										</span>
									)}
								</span>
								<span className="flex flex-wrap gap-0.5 md:hidden" aria-hidden="true">
									{dayEvents.map((e) => (
										<span key={e.id} className={`h-1.5 w-1.5 rounded-full ${eventClasses(e)}`} />
									))}
								</span>
							</button>
						);
					})}
			</div>

			{selected && (
				<section aria-label={selected} className="rounded-xl border border-border bg-surface p-4">
					<CalendarAgenda
						events={byDay.get(selected) ?? []}
						blackouts={blackouts}
						alwaysShow={[selected]}
						onSelectEvent={onSelectEvent}
					/>
					{!readOnly && (
						<Button onClick={() => onAddEvent(selected)} variant="outline" className="mt-3">
							<Icon name="add" size={18} />
							{t("coach.calendar.addEvent")}
						</Button>
					)}
				</section>
			)}
		</div>
	);
}
