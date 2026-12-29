import type { ReactNode } from "react";
import { Link } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";
import { Badge, Icon } from "@/components/ui";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { trainingDay, trainingState } from "../attendance/trainings";
import { lisbonParts } from "../calendar/calendarDates";
import { eventLabel } from "../calendar/eventStyle";
import { DayNumber } from "./DayNumber";

interface TrainingRowProps {
	readonly event: TeamEvent;
	readonly today: string;
	/** The address of a training's attendance. */
	readonly href: string;
	/** Opens an event that is not a training; left out when it can only be read. */
	readonly onOpenOther?: (event: TeamEvent) => void;
	/** Ticks the training among several to delete at once. */
	readonly selection?: { readonly selected: boolean; readonly onToggle: () => void };
	/** The day beside it, where the list is not already by day. */
	readonly showDay?: boolean;
}

const ROW =
	"flex min-h-14 w-full items-center gap-3 px-3 py-1.5 text-start transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary";

/**
 * One training of the week or the month, a tap away from its attendance; or an event of another
 * kind, which opens to be changed. While choosing several, a training is a checkbox instead.
 */
export function TrainingRow({
	event,
	today,
	href,
	onOpenOther,
	selection,
	showDay = false,
}: TrainingRowProps) {
	const day = trainingDay(event);
	const training = event.type === "TRAINING";
	const time = t("coach.presences.when", {
		start: lisbonParts(event.startsAt).time,
		end: lisbonParts(event.endsAt).time,
	});
	const content: ReactNode = (
		<>
			{showDay && <DayNumber day={day} />}
			<span className="min-w-0 flex-1">
				<span className="block font-semibold text-on-surface">
					{training ? time : eventLabel(event)}
				</span>
				<span className="block truncate text-sm text-text-light">
					{(training ? [event.title, event.location] : [time, event.location])
						.filter(Boolean)
						.join(", ")}
				</span>
			</span>
			{training && <StateBadge event={event} today={today} />}
		</>
	);

	if (training && selection) {
		return (
			<label className={`${ROW} cursor-pointer hover:bg-surface-dim`}>
				<input
					type="checkbox"
					checked={selection.selected}
					onChange={selection.onToggle}
					aria-label={`${dayTitle(day)}, ${time}`}
					className="checkbox-primary h-5 w-5 shrink-0 cursor-pointer"
				/>
				{content}
			</label>
		);
	}
	if (training) {
		return (
			<Link to={href} className={`${ROW} hover:bg-surface-dim`}>
				{content}
				<Icon name="chevron_right" className="text-text-light" />
			</Link>
		);
	}
	if (onOpenOther && !selection) {
		return (
			<button
				type="button"
				onClick={() => onOpenOther(event)}
				className={`${ROW} cursor-pointer hover:bg-surface-dim`}
			>
				{content}
				<Icon name="chevron_right" className="text-text-light" />
			</button>
		);
	}
	return <div className={ROW}>{content}</div>;
}

function StateBadge({ event, today }: Readonly<{ event: TeamEvent; today: string }>) {
	const state = trainingState(event, today);
	if (state === "next") return null;
	if (state === "todo") return <Badge variant="amber">{t("coach.trainings.toMark")}</Badge>;
	return (
		<Badge variant="navy" title={t("coach.trainings.state.done")}>
			{t("coach.trainings.came", {
				present: String(event.attendance?.present ?? 0),
				total: String(event.attendance?.total ?? 0),
			})}
		</Badge>
	);
}
