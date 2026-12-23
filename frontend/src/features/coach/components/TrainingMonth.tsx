import { Link } from "react-router";
import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { STATE_CLASSES } from "../attendance/trainingStyle";
import { trainingDay, trainingState } from "../attendance/trainings";
import { monthGrid } from "../calendar/calendarDates";
import { blackoutsOn, dayTitle } from "./CalendarAgenda";
import { WEEKDAYS_SHORT } from "./DayNumber";

interface TrainingMonthProps {
	/** "YYYY-MM". */
	readonly month: string;
	readonly today: string;
	readonly trainings: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly hrefOf: (training: TeamEvent) => string;
}

/** A month in weeks, each training day in the colour of its attendance and a tap away from it. */
export function TrainingMonth({ month, today, trainings, blackouts, hrefOf }: TrainingMonthProps) {
	return (
		<div className="grid grid-cols-7 gap-px border border-border bg-border text-center">
			{WEEKDAYS_SHORT.map((name) => (
				<div key={name} className="bg-surface-dim py-1.5 text-xs text-text-light">
					{name}
				</div>
			))}
			{monthGrid(month)
				.flat()
				.map((day) => {
					if (!day.startsWith(month))
						return <div key={day} aria-hidden="true" className="bg-surface-dim" />;
					const list = trainings.filter((x) => trainingDay(x) === day);
					// With two on a day, the one still to mark comes first.
					const training = list.find((x) => trainingState(x, today) === "todo") ?? list[0] ?? null;
					const off = blackoutsOn(blackouts, day)
						.map((b) => b.name)
						.join(", ");
					const number = (
						<span className={day === today ? "underline decoration-2 underline-offset-4" : ""}>
							{Number(day.slice(8))}
						</span>
					);
					const cell = "flex items-center justify-center font-display text-xl font-extrabold";
					if (!training) {
						return (
							<div
								key={day}
								title={off || undefined}
								className={`${cell} min-h-14 md:min-h-18 ${off ? "bg-surface-container-high" : "bg-surface"} text-text-light`}
							>
								{number}
							</div>
						);
					}
					const state = trainingState(training, today);
					return (
						<div key={day} className="min-h-14 bg-surface p-1 md:min-h-18">
							<Link
								to={hrefOf(training)}
								aria-label={`${dayTitle(day)}: ${t(`coach.trainings.state.${state}`)}`}
								className={`${cell} h-full transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${STATE_CLASSES[state]}`}
							>
								{number}
							</Link>
						</div>
					);
				})}
		</div>
	);
}
