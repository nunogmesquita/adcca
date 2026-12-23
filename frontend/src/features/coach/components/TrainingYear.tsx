import type { TeamEvent } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { STATE_CLASSES } from "../attendance/trainingStyle";
import { type TrainingState, trainingDay, trainingState } from "../attendance/trainings";
import { monthGrid, monthKey, monthStart, monthsBetween } from "../calendar/calendarDates";

const nameFormat = new Intl.DateTimeFormat("pt-PT", { month: "long", timeZone: "UTC" });

interface TrainingYearProps {
	/** First and last day of the season. */
	readonly from: string;
	readonly to: string;
	readonly today: string;
	readonly trainings: readonly TeamEvent[];
	readonly onSelectMonth: (month: string) => void;
}

function countLabel(count: number): string {
	if (count === 0) return t("coach.trainings.countNone");
	if (count === 1) return t("coach.trainings.countOne");
	return t("coach.trainings.count", { count: String(count) });
}

/** The season at a glance: a small calendar per month, which opens that month. */
export function TrainingYear({ from, to, today, trainings, onSelectMonth }: TrainingYearProps) {
	const states = new Map<string, TrainingState>();
	const counts = new Map<string, number>();
	for (const training of trainings) {
		const day = trainingDay(training);
		const state = trainingState(training, today);
		if (states.get(day) !== "todo") states.set(day, state);
		counts.set(monthKey(day), (counts.get(monthKey(day)) ?? 0) + 1);
	}

	return (
		<ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
			{monthsBetween(from, to).map((month) => {
				const name = nameFormat.format(new Date(`${monthStart(month)}T00:00:00Z`));
				const count = countLabel(counts.get(month) ?? 0);
				return (
					<li key={month}>
						<button
							type="button"
							onClick={() => onSelectMonth(month)}
							aria-label={`${name} ${month.slice(0, 4)}: ${count}`}
							className="flex h-full w-full cursor-pointer flex-col border border-border bg-surface p-2.5 text-start transition hover:border-navy-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						>
							<span className="mb-1.5 flex w-full flex-wrap items-baseline justify-between gap-x-2">
								<span className="text-sm font-bold text-on-surface first-letter:uppercase">
									{name}
								</span>
								<span className="text-xs text-text-light">{count}</span>
							</span>
							<span className="grid w-full grid-cols-7 gap-0.5" aria-hidden="true">
								{monthGrid(month)
									.flat()
									.map((day) => {
										const state = day.startsWith(month) ? states.get(day) : undefined;
										return (
											<span
												key={day}
												className={`flex aspect-square items-center justify-center text-[10px] leading-none ${state ? `font-semibold ${STATE_CLASSES[state]}` : "text-text-light"}`}
											>
												{day.startsWith(month) ? Number(day.slice(8)) : ""}
											</span>
										);
									})}
							</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}
