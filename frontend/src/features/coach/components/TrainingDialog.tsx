import { useState } from "react";
import type { TeamEvent, TeamEventInput } from "@/api/coachCalendar";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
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
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [confirming, setConfirming] = useState(false);

	const endsBeforeStart = start !== "" && end !== "" && end <= start;
	const untilBeforeDate = repeat && until !== "" && date !== "" && until < date;
	const incomplete = !date || !start || !end || (repeat && !until);

	const run = async (action: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(errorMessage(err, t("coach.calendar.errorSave")));
			setConfirming(false);
			setBusy(false);
		}
	};

	const submit = (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (incomplete || endsBeforeStart || untilBeforeDate) return;
		void run(() =>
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
			}),
		);
	};

	return (
		<Dialog
			open
			onClose={onClose}
			title={t(training ? "coach.trainings.edit" : "coach.trainings.add")}
		>
			<form onSubmit={submit} className="space-y-3">
				{error && <Alert>{error}</Alert>}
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
				<DialogFooter>
					{training && (
						<Button
							type="button"
							variant="danger"
							onClick={() => setConfirming(true)}
							className="sm:mr-auto"
						>
							{t("coach.trainings.delete")}
						</Button>
					)}
					<Button type="button" variant="outline" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button
						type="submit"
						loading={busy}
						loadingText={t("common.saving")}
						disabled={busy || incomplete || endsBeforeStart || untilBeforeDate}
					>
						{t(training ? "coach.trainings.saveChanges" : "coach.trainings.create")}
					</Button>
				</DialogFooter>
			</form>
			{training && (
				<ConfirmDialog
					open={confirming}
					title={t("coach.trainings.deleteTitle")}
					message={deleteMessage(training)}
					confirmLabel={t("coach.trainings.delete")}
					cancelLabel={t("coach.trainings.keep")}
					loading={busy}
					loadingText={t("common.saving")}
					onConfirm={() => void run(onDelete)}
					onCancel={() => setConfirming(false)}
				/>
			)}
		</Dialog>
	);
}
