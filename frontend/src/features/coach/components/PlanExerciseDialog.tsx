import { useState } from "react";
import type { ExerciseInput, UploadedDiagram } from "@/api/coachLibrary";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { FUTSAL } from "@/utils/sportRules";
import {
	type ExerciseForm,
	emptyExerciseForm,
	exerciseProblem,
	sameExercise,
	toExerciseForm,
	toExerciseInput,
} from "../library/exerciseForm";
import { type DraftExercise, newKey, toInput } from "../plan/utPlan";
import { ExerciseFields } from "./ExerciseFields";
import { type SaveChoice, SaveChoiceDialog } from "./SaveChoiceDialog";

/** What the library answers when a plan's exercise is saved there. */
export interface LibraryResult {
	id: string;
	currentVersion: number;
	diagramUrl: string | null;
}

interface PlanExerciseDialogProps {
	/** The exercise being edited, or null for a new one. */
	readonly exercise: DraftExercise | null;
	readonly upload: (file: File) => Promise<UploadedDiagram>;
	readonly createInLibrary: (input: ExerciseInput) => Promise<LibraryResult>;
	readonly updateInLibrary: (id: string, input: ExerciseInput) => Promise<LibraryResult>;
	readonly onSave: (exercise: DraftExercise) => void;
	readonly onClose: () => void;
	/** Which part a new exercise starts in. */
	readonly defaultPart?: ExerciseForm["part"];
	/** The team's sport: only futsal's exercises carry the referencial. */
	readonly sport?: string;
}

/**
 * Adds or edits an exercise of a plan. A new exercise also goes into the club library. Changing one
 * that came from the library asks where the changes go: this training only, the library, or a new
 * library exercise.
 */
export function PlanExerciseDialog({
	exercise,
	upload,
	createInLibrary,
	updateInLibrary,
	onSave,
	onClose,
	defaultPart = "MAIN",
	sport,
}: PlanExerciseDialogProps) {
	const [form, setForm] = useState<ExerciseForm>(
		exercise ? toExerciseForm(exercise.content) : emptyExerciseForm(defaultPart),
	);
	const [choosing, setChoosing] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const problem = exerciseProblem(form);
	const input = toExerciseInput(form);
	const source = exercise?.sourceExerciseId ?? null;
	const changed = !exercise || !sameExercise(input, toInput(exercise.content));

	const keep = (fields: { id: string | null; version: number | null }, url: string | null) => {
		onSave({
			key: exercise?.key ?? newKey(),
			sourceExerciseId: fields.id,
			sourceVersion: fields.version,
			content: { ...input, diagramUrl: url ?? form.diagramUrl },
		});
	};

	const run = async (action: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.plan.exerciseDialog.error"));
			setBusy(false);
		}
	};

	const saveNew = () =>
		run(async () => {
			const created = await createInLibrary(input);
			keep({ id: created.id, version: created.currentVersion }, created.diagramUrl);
		});

	const choose = (choice: SaveChoice) =>
		run(async () => {
			if (choice === "THIS_ONLY") {
				keep({ id: source, version: exercise?.sourceVersion ?? null }, null);
			} else if (choice === "UPDATE_LIBRARY" && source) {
				const updated = await updateInLibrary(source, input);
				keep({ id: updated.id, version: updated.currentVersion }, updated.diagramUrl);
			} else {
				const created = await createInLibrary(input);
				keep({ id: created.id, version: created.currentVersion }, created.diagramUrl);
			}
		});

	const submit = () => {
		if (!changed && exercise) return onSave(exercise);
		if (source) return setChoosing(true);
		return exercise ? keep({ id: null, version: null }, null) : void saveNew();
	};

	if (choosing) {
		return (
			<SaveChoiceDialog
				busy={busy}
				error={error}
				onChoose={choose}
				onCancel={() => setChoosing(false)}
			/>
		);
	}

	return (
		<Dialog
			open
			onClose={onClose}
			maxWidth="max-w-2xl"
			title={
				exercise
					? t("coach.plan.exerciseDialog.editTitle")
					: t("coach.plan.exerciseDialog.newTitle")
			}
		>
			<div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
				{!exercise && (
					<p className="text-sm text-text-light">{t("coach.plan.exerciseDialog.newHint")}</p>
				)}
				{error && <Alert>{error}</Alert>}
				<ExerciseFields
					form={form}
					onChange={setForm}
					upload={upload}
					disabled={busy}
					futsal={(sport ?? FUTSAL) === FUTSAL}
				/>
			</div>
			{problem && (
				<p className="text-sm text-status-danger-text">{t(`coach.library.problem.${problem}`)}</p>
			)}
			<DialogFooter>
				<Button variant="outline" onClick={onClose} disabled={busy}>
					{t("confirmDialog.cancel")}
				</Button>
				<Button
					loading={busy}
					loadingText={t("coach.library.saving")}
					disabled={busy || problem !== null}
					onClick={submit}
				>
					{t("coach.plan.exerciseDialog.save")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
