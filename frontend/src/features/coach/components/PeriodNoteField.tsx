import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

const NOTE_MAX = 2000;

interface PeriodNoteFieldProps {
	/** Names the period, e.g. "Semana 42". */
	readonly period: string;
	readonly value: string;
	/** Saves the note; an empty note removes it. A rejection is shown under the field. */
	readonly onSave: (note: string) => Promise<void>;
}

/** The objectives of a week or a month: a short free text with its own save button. */
export function PeriodNoteField({ period, value, onSave }: PeriodNoteFieldProps) {
	const [draft, setDraft] = useState(value);
	const [saving, setSaving] = useState(false);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const readOnly = useReadOnly();

	// Follow a new value while rendering: an effect would also run just after the box first shows,
	// and could undo what was typed in between.
	const [shown, setShown] = useState(value);
	if (shown !== value) {
		setShown(value);
		setDraft(value);
		setError(null);
	}

	const dirty = draft.trim() !== value.trim();

	const save = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		setSaving(true);
		setError(null);
		try {
			await onSave(draft.trim());
			setSaved(true);
		} catch (err) {
			setError(errorMessage(err, t("coach.calendar.errorSave")));
		} finally {
			setSaving(false);
		}
	};

	return (
		<form onSubmit={save} className="space-y-2">
			<label className="block">
				<span className="text-label mb-1 block text-on-surface">
					{t("coach.calendar.objectives")} · {period}
				</span>
				<textarea
					value={draft}
					maxLength={NOTE_MAX}
					rows={3}
					disabled={readOnly}
					onChange={(e) => {
						setDraft(e.target.value);
						setSaved(false);
					}}
					placeholder={t("coach.calendar.objectivesPlaceholder")}
					className="form-input resize-y"
				/>
			</label>
			{error && <Alert>{error}</Alert>}
			{!readOnly && (
				<div className="flex items-center justify-end gap-3">
					{saved && (
						<span role="status" className="text-xs text-text-light">
							{t("coach.calendar.objectivesSaved")}
						</span>
					)}
					<Button
						type="submit"
						variant="outline"
						loading={saving}
						loadingText={t("common.saving")}
						disabled={saving || !dirty}
					>
						{t("coach.calendar.saveObjectives")}
					</Button>
				</div>
			)}
		</form>
	);
}
