import { useEffect, useState } from "react";
import { fetchWeekPlan, saveWeekPlan, type WeekPlan } from "@/api/coachPlan";
import { PeriodNoteField } from "./PeriodNoteField";

interface WeekNoteFieldProps {
	readonly teamId: string;
	/** Any day of the week. */
	readonly day: string;
	readonly period: string;
}

/** The objectives of a week as one note, for the teams that don't plan in blocks. */
export function WeekNoteField({ teamId, day, period }: WeekNoteFieldProps) {
	const [week, setWeek] = useState<WeekPlan | null>(null);

	useEffect(() => {
		let cancelled = false;
		fetchWeekPlan(teamId, day)
			.then((loaded) => !cancelled && setWeek(loaded))
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [teamId, day]);

	if (!week) return null;

	return (
		<PeriodNoteField
			period={period}
			value={week.objectives.join("\n")}
			onSave={async (note) => {
				setWeek(
					await saveWeekPlan(teamId, day, {
						objectives: note ? [note] : [],
						lastGameNotes: week.lastGameNotes,
						opponentNotes: week.opponentNotes,
					}),
				);
			}}
		/>
	);
}
