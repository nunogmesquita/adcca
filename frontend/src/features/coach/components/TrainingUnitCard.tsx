import { Link } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";
import { Badge } from "@/components/ui/Badge";
import { IconButton } from "@/components/ui/IconButton";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "./CalendarAgenda";

interface TrainingUnitCardProps {
	/** A calendar event of type TRAINING. */
	readonly event: TeamEvent;
	/** Where opening the training unit leads. */
	readonly to: string;
	readonly today: string;
	/** Offers to cancel (delete) the training from the card itself. */
	readonly onCancel?: () => void;
	/** Ticks the unit among several to delete at once: a checkbox at the card's start. */
	readonly selection?: { readonly selected: boolean; readonly onToggle: () => void };
}

/** One training unit in the list: its UT number, when and where, and a way to cancel it. */
export function TrainingUnitCard({ event, to, today, onCancel, selection }: TrainingUnitCardProps) {
	const start = lisbonParts(event.startsAt);
	const end = lisbonParts(event.endsAt);

	const label =
		event.utNumber != null
			? t("coach.calendar.utLabel", { number: String(event.utNumber) })
			: t("coach.units.training");

	// The whole card opens the unit (its link stretches over it); the cancel button sits above.
	return (
		<div
			className={`relative flex items-center gap-4 rounded-xl border border-border p-4 ${event.attendanceTaken ? "bg-status-success-bg" : "bg-status-warning-bg"} transition hover:border-primary/50 hover:shadow-md has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-primary`}
		>
			{selection && (
				<input
					type="checkbox"
					checked={selection.selected}
					onChange={selection.onToggle}
					aria-label={t("coach.units.select", { unit: label })}
					className="checkbox-primary relative z-10 h-5 w-5 shrink-0 cursor-pointer"
				/>
			)}
			<div className="min-w-0 flex-1">
				<p className="text-xs text-text-light first-letter:uppercase">
					{dayTitle(start.date)} · {start.time}–{end.time}
				</p>
				<p className="mt-0.5 truncate text-base font-semibold text-on-surface">
					<Link to={to} className="after:absolute after:inset-0 focus-visible:outline-none">
						{label}
					</Link>
					{event.title && <span className="font-normal text-text-light"> · {event.title}</span>}
				</p>
				{event.location && (
					<p className="mt-1 truncate text-xs text-text-light">{event.location}</p>
				)}
			</div>
			{start.date === today && <Badge variant="navy">{t("coach.units.today")}</Badge>}
			{onCancel && (
				<IconButton
					icon="delete"
					tone="danger"
					label={t(start.date < today ? "coach.units.delete" : "coach.units.cancel", {
						unit: label,
					})}
					onClick={onCancel}
					className="relative z-10"
				/>
			)}
		</div>
	);
}
