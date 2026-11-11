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
import { ExerciseVersionsList } from "./ExerciseVersionsList";

interface ExerciseDialogProps {
	/** The exercise being edited, or null for a new one. */
	readonly exercise: Exercise | null;
	/** Whether the signed-in coach created it, which is who may delete it. */
	readonly canDelete: boolean;
	readonly upload: (file: File) => Promise<UploadedDiagram>;
	readonly onSave: (input: ExerciseInput) => Promise<void>;
	readonly onRestore: (versionNo: number) => Promise<void>;
	readonly onDelete: () => Promise<void>;
	readonly onClose: () => void;
	/** The library a new exercise goes in; an existing one keeps its own. */
	readonly sport?: string;
}

/** Creates or improves one library exercise; every save is kept as a version. */
export function ExerciseDialog({
	exercise,
	canDelete,
	upload,
	onSave,
	onRestore,
	onDelete,
	onClose,
	sport,
}: ExerciseDialogProps) {
	const [form, setForm] = useState<ExerciseForm>(
		exercise ? toExerciseForm(exercise) : emptyExerciseForm(),
	);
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
					<>
						<p className="text-xs text-text-light">
							{t("coach.library.by", {
								author: exercise.lastEditorName ?? t("coach.library.unknownAuthor"),
								date: formatDate(exercise.updatedAt),
							})}
						</p>
						<ExerciseVersionsList
							versions={exercise.versions}
							currentVersion={exercise.currentVersion}
							onRestore={async (versionNo) => {
								await run(() => onRestore(versionNo), t("coach.library.errorRestore"));
							}}
						/>
					</>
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
