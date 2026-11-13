import { Link } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "./CalendarAgenda";

interface TrainingUnitCardProps {
	/** A calendar event of type TRAINING. */
	readonly event: TeamEvent;
	/** Where opening the training unit leads. */
	readonly to: string;
	readonly today: string;
}

/** One training unit in the list: its UT number, when and where. */
export function TrainingUnitCard({ event, to, today }: TrainingUnitCardProps) {
	const start = lisbonParts(event.startsAt);
	const end = lisbonParts(event.endsAt);

	return (
		<Link
			to={to}
			className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4 transition hover:border-primary/50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
		>
			<div className="min-w-0 flex-1">
				<p className="text-xs text-text-light first-letter:uppercase">
					{dayTitle(start.date)} · {start.time}–{end.time}
				</p>
				<p className="mt-0.5 truncate text-base font-semibold text-on-surface">
					{event.utNumber != null
						? t("coach.calendar.utLabel", { number: String(event.utNumber) })
						: t("coach.units.training")}
					{event.title && <span className="font-normal text-text-light"> · {event.title}</span>}
				</p>
				{event.location && (
					<p className="mt-1 truncate text-xs text-text-light">{event.location}</p>
				)}
			</div>
			{start.date === today && <Badge variant="navy">{t("coach.units.today")}</Badge>}
		</Link>
	);
}
