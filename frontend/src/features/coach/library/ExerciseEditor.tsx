import { useState } from "react";
import {
	createExercise,
	deleteExercise,
	type Exercise,
	updateExercise,
	uploadDiagram,
} from "@/api/coachLibrary";
import type { DiagramFrame } from "@/api/coachMoves";
import { Alert, Button, ConfirmDialog } from "@/components/ui";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { useGoBack } from "@/hooks/useGoBack";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { FUTSAL } from "@/utils/sportRules";
import { DiagramField } from "../components/DiagramField";
import { ExerciseFields } from "../components/ExerciseFields";
import { ExerciseTexts } from "../components/ExerciseTexts";
import { HistoryBackLink } from "../components/HistoryBackLink";
import { CourtBoardEditor } from "../playbook/components/CourtBoardEditor";
import { emptyFrame } from "../playbook/diagramEdits";
import { pictureOf } from "../playbook/movePicture";
import { useDiagramEditor } from "../playbook/useDiagramEditor";
import { followDrawing } from "./drawnMaterials";
import {
	type ExerciseForm,
	emptyExerciseForm,
	exerciseProblem,
	sameName,
	toExerciseForm,
	toExerciseInput,
} from "./exerciseForm";

const LIBRARY = "/treinador/biblioteca";

type DiagramMode = "draw" | "image";

interface ExerciseEditorProps {
	/** The exercise being improved, or null for a new one. */
	readonly exercise: Exercise | null;
	/** The exercise a new one starts as a copy of. */
	readonly copyOf: Exercise | null;
	/** The library it is in, or goes in. */
	readonly sport: string;
}

/**
 * An exercise on a page of its own: its diagram, drawn on the court or brought as an image, with its
 * texts under it, and everything else about it beside them. A drawing is saved with its picture, which is what lists, training
 * plans and PDFs show.
 */
export function ExerciseEditor({ exercise, copyOf, sport }: ExerciseEditorProps) {
	const futsal = sport === FUTSAL;
	const source = exercise ?? copyOf;
	const goBack = useGoBack(LIBRARY);
	const [form, setForm] = useState<ExerciseForm>(() =>
		source ? toExerciseForm(source) : emptyExerciseForm(),
	);
	// The board is a futsal court. An exercise that came with an image opens on it.
	const [mode, setMode] = useState<DiagramMode>(
		futsal && (source?.drawing || !source?.diagramDocumentId) ? "draw" : "image",
	);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [confirmDelete, setConfirmDelete] = useState(false);

	const editor = useDiagramEditor([form.drawing ?? emptyFrame()], ([drawing = null]) =>
		setForm((now) => ({
			...now,
			drawing,
			materials: followDrawing(now.materials, now.drawing, drawing),
		})),
	);

	const stillTheCopy = copyOf != null && sameName(form.name, copyOf.name);
	const problem = exerciseProblem(form);
	const message = stillTheCopy
		? t("coach.library.problem.sameName", { name: copyOf.name })
		: problem && t(`coach.library.problem.${problem}`);

	/** What to save as the diagram: the drawing with its picture, or the image. */
	const diagram = async (): Promise<Pick<ExerciseForm, "drawing" | "diagramDocumentId">> => {
		const drawing = mode === "draw" && form.drawing?.items.length ? form.drawing : null;
		if (drawing) return { drawing, diagramDocumentId: await pictureIdOf(drawing) };
		// Nothing drawn: a picture of an older drawing goes with it, an image that was there stays.
		const wiped = mode === "draw" && source?.drawing != null;
		return { drawing: null, diagramDocumentId: wiped ? null : form.diagramDocumentId };
	};

	const pictureIdOf = async (drawing: DiagramFrame): Promise<string> => {
		if (form.diagramDocumentId && JSON.stringify(drawing) === JSON.stringify(source?.drawing)) {
			return form.diagramDocumentId;
		}
		const picture = await pictureOf(drawing);
		const file = new File([picture], "esquema.png", { type: "image/png" });
		return (await uploadDiagram(file)).documentId;
	};

	const run = async (action: () => Promise<unknown>, failure: string) => {
		setBusy(true);
		setError(null);
		try {
			await action();
			goBack();
		} catch (err) {
			setError(err instanceof Error ? err.message : failure);
			setBusy(false);
		}
	};

	const save = () =>
		run(async () => {
			const input = toExerciseInput({ ...form, ...(await diagram()) });
			if (exercise) await updateExercise(exercise.id, input);
			else await createExercise({ ...input, sport });
		}, t("coach.library.errorSave"));

	return (
		<div className="space-y-5">
			<HistoryBackLink fallback={LIBRARY} />
			<div className="flex flex-wrap items-end justify-between gap-3">
				<h1 className="min-w-0 break-words font-display text-4xl font-extrabold leading-none text-navy-ink">
					{form.name || t("coach.library.newTitle")}
				</h1>
				<Button
					onClick={save}
					loading={busy}
					loadingText={t("coach.library.saving")}
					disabled={busy || message != null}
				>
					{t("coach.library.save")}
				</Button>
			</div>
			{message && <p className="text-sm text-status-danger-text">{message}</p>}
			{error && <Alert>{error}</Alert>}

			<div className="grid grid-cols-1 gap-6 min-[1400px]:grid-cols-[minmax(0,1fr)_30rem]">
				<div className="min-w-0 space-y-6">
					<section aria-label={t("coach.library.diagram.label")} className="space-y-4">
						{futsal && (
							<ChipGroup<DiagramMode>
								legend={t("coach.library.diagram.label")}
								hideLegend
								name="exercise-diagram"
								value={mode}
								onChange={setMode}
								options={[
									{ value: "draw", label: t("coach.library.diagram.draw") },
									{ value: "image", label: t("coach.library.diagram.image") },
								]}
							/>
						)}
						{mode === "draw" ? (
							<>
								{form.diagramUrl && !source?.drawing && !form.drawing?.items.length && (
									<p className="text-sm text-on-surface-variant">
										{t("coach.library.diagram.imageStays")}
									</p>
								)}
								<CourtBoardEditor editor={editor} title={form.name} onError={setError} exercise />
							</>
						) : (
							<DiagramField
								value={
									form.diagramDocumentId
										? { documentId: form.diagramDocumentId, url: form.diagramUrl }
										: null
								}
								exerciseName={form.name}
								onUpload={uploadDiagram}
								disabled={busy}
								onChange={(image) =>
									setForm((now) => ({
										...now,
										diagramDocumentId: image?.documentId ?? null,
										diagramUrl: image?.url ?? null,
									}))
								}
							/>
						)}
					</section>
					<ExerciseTexts form={form} onChange={setForm} />
				</div>
				<ExerciseFields
					form={form}
					onChange={setForm}
					upload={uploadDiagram}
					disabled={busy}
					futsal={futsal}
					diagram={false}
					texts={false}
				/>
			</div>

			{exercise && (
				<div className="flex flex-wrap items-center justify-between gap-3">
					<p className="text-sm text-text-light">
						{t("coach.library.by", {
							author: exercise.lastEditorName ?? t("coach.library.unknownAuthor"),
							date: formatDate(exercise.updatedAt),
						})}
					</p>
					<Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={busy}>
						{t("coach.library.delete")}
					</Button>
				</div>
			)}
			<ConfirmDialog
				open={confirmDelete}
				title={t("coach.library.deleteTitle")}
				message={t("coach.library.deleteBody")}
				confirmLabel={t("coach.library.delete")}
				variant="danger"
				loading={busy}
				onCancel={() => setConfirmDelete(false)}
				onConfirm={() => {
					setConfirmDelete(false);
					if (exercise) {
						void run(() => deleteExercise(exercise.id), t("coach.library.errorDelete"));
					}
				}}
			/>
		</div>
	);
}
