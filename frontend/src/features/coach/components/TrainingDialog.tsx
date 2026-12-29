import { useState } from "react";
import type { TeamEvent, TeamEventInput } from "@/api/coachCalendar";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormDialog } from "@/components/ui/FormDialog";
import { useQuestion } from "@/hooks/useQuestion";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { trainingDay } from "../attendance/trainings";
import { lisbonInstant, lisbonParts } from "../calendar/calendarDates";

const LOCATION_MAX = 255;

interface TrainingDialogProps {
	/** The training being changed, or null for a new one. */
	readonly training: TeamEvent | null;
	/** What a new training starts with. */
	readonly defaults: {
		date: string;
		start: string;
		end: string;
		location: string;
		/** The last day a weekly repeat offers: the end of the season. */
		repeatUntil: string;
	};
	/** Saves it; a rejection is shown here and the dialog stays open. */
	readonly onSave: (input: TeamEventInput) => Promise<void>;
	readonly onDelete: () => Promise<void>;
	readonly onClose: () => void;
}

/** What deleting a training takes with it, in words. */
function deleteMessage(training: TeamEvent): string {
	const day = dayTitle(trainingDay(training));
	const count = training.attendance?.total ?? 0;
	if (count === 0) return t("coach.trainings.deleteMessage", { day });
	if (count === 1) return t("coach.trainings.deleteRecordedOne", { day });
	return t("coach.trainings.deleteRecorded", { day, count: String(count) });
}

/**
 * Creates or changes one training of the simple portal: day, times and place. A change reaches only
 * this training, and deleting it says how many presences go with it. Times are Lisbon time.
 */
export function TrainingDialog({
	training,
	defaults,
	onSave,
	onDelete,
	onClose,
}: TrainingDialogProps) {
	const [date, setDate] = useState(training ? trainingDay(training) : defaults.date);
	const [start, setStart] = useState(
		training ? lisbonParts(training.startsAt).time : defaults.start,
	);
	const [end, setEnd] = useState(training ? lisbonParts(training.endsAt).time : defaults.end);
	const [location, setLocation] = useState(
		training ? (training.location ?? "") : defaults.location,
	);
	const [repeat, setRepeat] = useState(false);
	const [until, setUntil] = useState(defaults.repeatUntil);
	const deletion = useQuestion<TeamEvent>();

	const endsBeforeStart = start !== "" && end !== "" && end <= start;
	const untilBeforeDate = repeat && until !== "" && date !== "" && until < date;
	const incomplete = !date || !start || !end || (repeat && !until);

	const save = () =>
		onSave({
			type: "TRAINING",
			title: training?.title ?? null,
			startsAt: lisbonInstant(date, start),
			endsAt: lisbonInstant(date, end),
			location: location.trim() || null,
			notes: training?.notes ?? null,
			version: training?.version,
			...(training ? { scope: "ONE" as const } : {}),
			...(repeat ? { repeatWeeklyUntil: until } : {}),
		});

	return (
		<>
			<FormDialog
				title={t(training ? "coach.trainings.edit" : "coach.trainings.add")}
				submitLabel={t(training ? "coach.trainings.saveChanges" : "coach.trainings.create")}
				submitDisabled={incomplete || endsBeforeStart || untilBeforeDate}
				onSubmit={save}
				onClose={onClose}
				footerStart={
					training &&
					((run) => (
						<Button
							variant="danger"
							onClick={() => run(async () => (await deletion.ask(training)) && onDelete())}
						>
							{t("coach.trainings.delete")}
						</Button>
					))
				}
			>
				<div className="space-y-3">
					<Field
						label={t("coach.trainings.day")}
						type="date"
						value={date}
						onChange={setDate}
						required
					/>
					<div className="grid grid-cols-2 gap-3">
						<Field
							label={t("coach.trainings.start")}
							type="time"
							value={start}
							onChange={setStart}
							required
						/>
						<Field
							label={t("coach.trainings.end")}
							type="time"
							value={end}
							onChange={setEnd}
							required
						/>
					</div>
					{endsBeforeStart && (
						<p role="alert" className="text-xs text-status-danger-text">
							{t("coach.calendar.eventEndBeforeStart")}
						</p>
					)}
					<Field
						label={t("coach.trainings.place")}
						value={location}
						onChange={setLocation}
						maxLength={LOCATION_MAX}
					/>
					{!training && (
						<CheckboxField
							label={t("coach.calendar.repeatWeekly")}
							checked={repeat}
							onChange={setRepeat}
						/>
					)}
					{repeat && (
						<Field
							label={t("coach.calendar.repeatUntil")}
							type="date"
							value={until}
							min={date}
							onChange={setUntil}
							required
						/>
					)}
					{untilBeforeDate && (
						<p role="alert" className="text-xs text-status-danger-text">
							{t("coach.calendar.repeatUntilBefore")}
						</p>
					)}
				</div>
			</FormDialog>
			{deletion.asked && (
				<ConfirmDialog
					open
					title={t("coach.trainings.deleteTitle")}
					message={deleteMessage(deletion.asked)}
					confirmLabel={t("coach.trainings.delete")}
					cancelLabel={t("coach.trainings.keep")}
					onConfirm={() => deletion.answer(true)}
					onCancel={() => deletion.answer(false)}
				/>
			)}
		</>
	);
}
