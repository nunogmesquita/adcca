import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { CalendarAgenda } from "./CalendarAgenda";

interface PeriodEventsProps {
	/** "Eventos da semana". */
	readonly title: string;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	/** Picks one to keep, change or remove. */
	readonly onSelectEvent: (event: TeamEvent) => void;
}

/** The events of the week or month as a list, so each can be opened and changed or removed. */
export function PeriodEvents({
	title,
	events,
	blackouts,
	onSelectEvent,
}: Readonly<PeriodEventsProps>) {
	return (
		<section className="space-y-2">
			<h2 className="text-base font-semibold text-on-surface">{title}</h2>
			<CalendarAgenda events={events} blackouts={blackouts} onSelectEvent={onSelectEvent} />
		</section>
	);
}
