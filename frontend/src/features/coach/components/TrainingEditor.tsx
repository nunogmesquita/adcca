import {
	createEvent,
	deleteEvent,
	type TeamCalendar,
	type TeamEvent,
	updateEvent,
} from "@/api/coachCalendar";
import { trainingsOf, usualTraining } from "../attendance/trainings";
import { TrainingDialog } from "./TrainingDialog";

/** The training being changed, or the day of a new one. */
export type TrainingEdit = { training: TeamEvent } | { date: string };

interface TrainingEditorProps {
	readonly teamId: string;
	readonly calendar: TeamCalendar;
	readonly edit: TrainingEdit;
	readonly onClose: () => void;
	readonly onCreated: (training: TeamEvent) => Promise<void> | void;
	readonly onChanged: () => Promise<void> | void;
	readonly onDeleted: () => Promise<void> | void;
}

/** The training dialog with its saving, the same on Presenças and on Treinos. */
export function TrainingEditor({
	teamId,
	calendar,
	edit,
	onClose,
	onCreated,
	onChanged,
	onDeleted,
}: TrainingEditorProps) {
	const training = "training" in edit ? edit.training : null;
	const date = "date" in edit ? edit.date : "";
	return (
		<TrainingDialog
			training={training}
			defaults={{
				date,
				...usualTraining(trainingsOf(calendar.events), date || calendar.settings.trainingStart),
				repeatUntil: calendar.settings.trainingEnd,
			}}
			onSave={async (input) => {
				if (training) {
					await updateEvent(teamId, training.id, input);
					await onChanged();
				} else {
					await onCreated(await createEvent(teamId, input));
				}
			}}
			onDelete={async () => {
				if (!training) return;
				await deleteEvent(teamId, training.id);
				await onDeleted();
			}}
			onClose={onClose}
		/>
	);
}
