import { useState } from "react";
import type { Exercise, ExerciseInput, UploadedDiagram } from "@/api/coachLibrary";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { FUTSAL } from "@/utils/sportRules";
import {
	type ExerciseForm,
	emptyExerciseForm,
	exerciseProblem,
	toExerciseForm,
	toExerciseInput,
} from "../library/exerciseForm";
import { ExerciseFields } from "./ExerciseFields";

interface ExerciseDialogProps {
	/** The exercise being edited, or null for a new one. */
	readonly exercise: Exercise | null;
	/** The exercise a new one starts as a copy of. */
	readonly copyOf?: Exercise | null;
	/** Starts a new exercise from this one; left out for a new one. */
	readonly onDuplicate?: () => void;
	/** Whether the signed-in coach created it, which is who may delete it. */
	readonly canDelete: boolean;
	readonly upload: (file: File) => Promise<UploadedDiagram>;
	readonly onSave: (input: ExerciseInput) => Promise<void>;
	readonly onDelete: () => Promise<void>;
	readonly onClose: () => void;
	/** The library a new exercise goes in; an existing one keeps its own. */
	readonly sport?: string;
}

/** Creates or improves one library exercise. */
export function ExerciseDialog({
	exercise,
	copyOf = null,
	onDuplicate,
	canDelete,
	upload,
	onSave,
	onDelete,
	onClose,
	sport,
}: ExerciseDialogProps) {
	const [form, setForm] = useState<ExerciseForm>(() => {
		if (exercise) return toExerciseForm(exercise);
		if (!copyOf) return emptyExerciseForm();
		const name = t("coach.library.copyName", { name: copyOf.name }).slice(0, 160);
		return { ...toExerciseForm(copyOf), name };
	});
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const problem = exerciseProblem(form);

	const run = async (action: () => Promise<void>, fallback: string) => {
		setSaving(true);
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(err instanceof Error ? err.message : fallback);
			setSaving(false);
		}
	};

	return (
		<Dialog
			open
			onClose={onClose}
			maxWidth="max-w-2xl"
			title={exercise ? t("coach.library.editTitle") : t("coach.library.newTitle")}
		>
			<div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
				{error && <Alert>{error}</Alert>}
				<ExerciseFields
					form={form}
					onChange={setForm}
					upload={upload}
					disabled={saving}
					futsal={(exercise?.sport ?? sport ?? FUTSAL) === FUTSAL}
				/>
				{exercise && (
					<p className="text-xs text-text-light">
						{t("coach.library.by", {
							author: exercise.lastEditorName ?? t("coach.library.unknownAuthor"),
							date: formatDate(exercise.updatedAt),
						})}
					</p>
				)}
			</div>
			{problem && (
				<p className="text-sm text-status-danger-text">{t(`coach.library.problem.${problem}`)}</p>
			)}
			<DialogFooter>
				{exercise && canDelete && (
					<Button
						variant="outline"
						className="mr-auto"
						disabled={saving}
						onClick={() => setConfirmingDelete(true)}
					>
						{t("coach.library.delete")}
					</Button>
				)}
				{exercise && onDuplicate && (
					<Button variant="outline" onClick={onDuplicate} disabled={saving}>
						{t("coach.library.duplicate")}
					</Button>
				)}
				<Button variant="outline" onClick={onClose} disabled={saving}>
					{t("confirmDialog.cancel")}
				</Button>
				<Button
					loading={saving}
					loadingText={t("coach.library.saving")}
					disabled={saving || problem !== null}
					onClick={() => run(() => onSave(toExerciseInput(form)), t("coach.library.errorSave"))}
				>
					{t("coach.library.save")}
				</Button>
			</DialogFooter>
			<ConfirmDialog
				open={confirmingDelete}
				title={t("coach.library.deleteTitle")}
				message={t("coach.library.deleteBody")}
				confirmLabel={t("coach.library.delete")}
				onConfirm={async () => {
					setConfirmingDelete(false);
					await run(onDelete, t("coach.library.errorDelete"));
				}}
				onCancel={() => setConfirmingDelete(false)}
			/>
		</Dialog>
	);
}
