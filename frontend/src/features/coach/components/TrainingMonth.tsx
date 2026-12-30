import { Link } from "react-router";
import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { STATE_CLASSES } from "../attendance/trainingStyle";
import { trainingDay, trainingState } from "../attendance/trainings";
import { monthGrid } from "../calendar/calendarDates";
import { blackoutsOn } from "./CalendarAgenda";
import { WEEKDAYS_SHORT } from "./DayNumber";

interface TrainingMonthProps {
	/** "YYYY-MM". */
	readonly month: string;
	readonly today: string;
	readonly trainings: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly hrefOf: (training: TeamEvent) => string;
	/** Adds a training on a day with none; left out where they can only be read. */
	readonly onAdd?: (day: string) => void;
}

/**
 * A month in weeks, each training day in the colour of its attendance and a tap away from it, and
 * each day with none a tap away from a new one.
 */
export function TrainingMonth({
	month,
	today,
	trainings,
	blackouts,
	hrefOf,
	onAdd,
}: TrainingMonthProps) {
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
						const empty = `${cell} min-h-14 md:min-h-18 ${off ? "bg-surface-container-high" : "bg-surface"} text-text-light`;
						return onAdd ? (
							<button
								type="button"
								key={day}
								title={off || undefined}
								aria-label={t("coach.trainings.addOn", {
									day: off ? `${dayTitle(day)}, ${off}` : dayTitle(day),
								})}
								onClick={() => onAdd(day)}
								className={`${empty} cursor-pointer transition hover:bg-surface-dim hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary`}
							>
								{number}
							</button>
						) : (
							<div key={day} title={off || undefined} className={empty}>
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
