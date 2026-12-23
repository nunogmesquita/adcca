import type { TeamEvent } from "@/api/coachCalendar";
import { lisbonParts, weekdayIndex } from "../calendar/calendarDates";

/** done: attendance is saved. todo: it happened, or is today, without attendance. next: still to come. */
export type TrainingState = "done" | "todo" | "next";

export const trainingDay = (training: Pick<TeamEvent, "startsAt">) =>
	lisbonParts(training.startsAt).date;

/** The trainings among a team's events, earliest first. */
export function trainingsOf(events: readonly TeamEvent[]): TeamEvent[] {
	return events
		.filter((e) => e.type === "TRAINING")
		.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function trainingState(training: TeamEvent, today: string): TrainingState {
	if (training.attendance) return "done";
	return trainingDay(training) > today ? "next" : "todo";
}

/** The training Presenças opens on: today's, else the latest past one, else the first to come. */
export function trainingToOpen(
	trainings: readonly TeamEvent[],
	today: string,
): TeamEvent | undefined {
	const ofToday = trainings.filter((x) => trainingDay(x) === today);
	return (
		ofToday.find((x) => !x.attendance) ??
		ofToday[0] ??
		trainings.filter((x) => trainingDay(x) < today).at(-1) ??
		trainings[0]
	);
}

/** When and where a new training on [date] most likely is: as the team's others, that weekday first. */
export function usualTraining(trainings: readonly TeamEvent[], date: string) {
	const like =
		trainings.find((x) => weekdayIndex(trainingDay(x)) === weekdayIndex(date)) ?? trainings[0];
	return {
		start: like ? lisbonParts(like.startsAt).time : "18:00",
		end: like ? lisbonParts(like.endsAt).time : "19:00",
		location: like?.location ?? "",
	};
}
