import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { EventChip } from "./EventChip";

const dayFormat = new Intl.DateTimeFormat("pt-PT", {
	weekday: "long",
	day: "numeric",
	month: "long",
	timeZone: "UTC",
});

/** "terça-feira, 13 de outubro" for a "YYYY-MM-DD" day. */
export function dayTitle(date: string): string {
	return dayFormat.format(new Date(`${date}T00:00:00Z`));
}

/** The blackouts (holiday, break...) that cover [date]. */
export function blackoutsOn(blackouts: readonly Blackout[], date: string): Blackout[] {
	return blackouts.filter((b) => b.startDate <= date && date <= b.endDate);
}

interface CalendarAgendaProps {
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly onSelectEvent: (event: TeamEvent) => void;
	/** Days to list even when they have nothing on, e.g. the day picked in the month grid. */
	readonly alwaysShow?: readonly string[];
	readonly emptyMessage?: string;
}

/** Events as a list grouped by day: the phone-friendly view, and the panel under the month grid. */
export function CalendarAgenda({
	events,
	blackouts,
	onSelectEvent,
	alwaysShow = [],
	emptyMessage = t("coach.calendar.emptyAgenda"),
}: CalendarAgendaProps) {
	const byDay = new Map<string, TeamEvent[]>();
	for (const day of alwaysShow) byDay.set(day, []);
	for (const event of events) {
		const day = lisbonParts(event.startsAt).date;
		byDay.set(day, [...(byDay.get(day) ?? []), event]);
	}
	const days = [...byDay.keys()].sort();

	if (days.length === 0) {
		return (
			<p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-text-light">
				{emptyMessage}
			</p>
		);
	}

	return (
		<ol className="space-y-4">
			{days.map((day) => (
				<li key={day}>
					<h3 className="text-sm font-semibold text-on-surface first-letter:uppercase">
						{dayTitle(day)}
					</h3>
					{blackoutsOn(blackouts, day).map((b) => (
						<p key={b.id} className="mt-1 text-xs text-status-warning-text">
							{/* A holiday may still have its training: it is named, not "Sem treino". */}
							{t(b.kind === "HOLIDAY" ? "coach.yearPlan.holiday" : "coach.calendar.blackout")}:{" "}
							{b.name}
						</p>
					))}
					<ul className="mt-2 space-y-1.5">
						{(byDay.get(day) ?? []).map((event) => (
							<li key={event.id}>
								<EventChip event={event} onSelect={onSelectEvent} detailed />
							</li>
						))}
						{(byDay.get(day) ?? []).length === 0 && (
							<li className="text-xs text-text-light">{t("coach.calendar.nothingToday")}</li>
						)}
					</ul>
				</li>
			))}
		</ol>
	);
}
