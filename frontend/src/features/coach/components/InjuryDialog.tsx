import { useState } from "react";
import type { Injury, InjuryInput } from "@/api/coachPhysical";
import { Field } from "@/components/form/Field";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface InjuryDialogProps {
	/** The injury being edited, or null to register a new one. */
	readonly injury: Injury | null;
	readonly onSave: (input: InjuryInput) => Promise<void>;
	readonly onClose: () => void;
}

/** Registers or edits an injury: what happened, when it started and ended, and when they should be back. */
export function InjuryDialog({ injury, onSave, onClose }: InjuryDialogProps) {
	const [description, setDescription] = useState(injury?.description ?? "");
	const [started, setStarted] = useState(injury?.startedOn ?? "");
	const [ended, setEnded] = useState(injury?.endedOn ?? "");
	const [expected, setExpected] = useState(injury?.expectedReturn ?? "");
	const [notes, setNotes] = useState(injury?.notes ?? "");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const endsBeforeStart = ended !== "" && started !== "" && ended < started;

	const submit = async () => {
		setBusy(true);
		setError(null);
		try {
			await onSave({
				startedOn: started || null,
				endedOn: ended || null,
				description: description.trim() || null,
				expectedReturn: expected || null,
				notes: notes.trim() || null,
			});
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.injuries.errorSave"));
			setBusy(false);
		}
	};

	return (
		<Dialog
			open
			onClose={onClose}
			maxWidth="max-w-lg"
			title={
				injury ? t("coach.physical.injuries.editTitle") : t("coach.physical.injuries.newTitle")
			}
		>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (!endsBeforeStart) void submit();
				}}
				className="space-y-4"
			>
				{error && <Alert>{error}</Alert>}
				<Field
					label={t("coach.physical.injuries.description")}
					value={description}
					maxLength={500}
					onChange={setDescription}
				/>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field
						label={t("coach.physical.injuries.started")}
						type="date"
						value={started}
						onChange={setStarted}
					/>
					{injury && (
						<Field
							label={t("coach.physical.injuries.ended")}
							type="date"
							value={ended}
							min={started || undefined}
							onChange={setEnded}
						/>
					)}
					<Field
						label={t("coach.physical.injuries.expectedReturn")}
						type="date"
						value={expected}
						onChange={setExpected}
					/>
				</div>
				<TextAreaField
					label={t("coach.physical.injuries.notes")}
					value={notes}
					maxLength={2000}
					onChange={setNotes}
				/>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose} disabled={busy}>
						{t("confirmDialog.cancel")}
					</Button>
					<Button
						type="submit"
						loading={busy}
						loadingText={t("coach.library.saving")}
						disabled={busy || endsBeforeStart}
					>
						{t("coach.physical.injuries.save")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
