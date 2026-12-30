import type { ReactNode } from "react";
import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { IconButton } from "@/components/ui/IconButton";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { trainingDay } from "../attendance/trainings";
import { weekDays } from "../calendar/calendarDates";
import { blackoutsOn } from "./CalendarAgenda";
import { DayNumber } from "./DayNumber";

interface TrainingWeekProps {
	/** Any day of the week to show. */
	readonly date: string;
	readonly today: string;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly renderEvent: (event: TeamEvent) => ReactNode;
	/** Adds a training on a day; left out when it can only be read. */
	readonly onAdd?: (day: string) => void;
}

/** The seven days of a week, one under the other: what is on, or the holiday that explains why not. */
export function TrainingWeek({
	date,
	today,
	events,
	blackouts,
	renderEvent,
	onAdd,
}: TrainingWeekProps) {
	return (
		<ol className="divide-y divide-border border border-border bg-surface">
			{weekDays(date).map((day) => {
				const list = events.filter((e) => trainingDay(e) === day);
				const off = blackoutsOn(blackouts, day);
				return (
					<li key={day} className="flex items-center gap-1 pl-3">
						<DayNumber day={day} today={day === today} />
						<div className="flex min-h-16 min-w-0 flex-1 flex-col justify-center">
							{off.length > 0 && (
								<p className="px-3 text-sm text-status-warning-text">
									{off.map((b) => b.name).join(", ")}
								</p>
							)}
							{list.map((event) => (
								<div key={event.id}>{renderEvent(event)}</div>
							))}
							{list.length === 0 && off.length === 0 && (
								<p className="px-3 text-sm text-text-light">{t("coach.trainings.noneOnDay")}</p>
							)}
						</div>
						{onAdd && list.length === 0 && (
							<IconButton
								icon="add"
								label={t("coach.trainings.addOn", { day: dayTitle(day) })}
								size="md"
								onClick={() => onAdd(day)}
							/>
						)}
					</li>
				);
			})}
		</ol>
	);
}
