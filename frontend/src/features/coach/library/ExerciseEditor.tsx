import { type ReactNode, useState } from "react";
import { type ExerciseInput, uploadDiagram } from "@/api/coachLibrary";
import type { DiagramFrame } from "@/api/coachMoves";
import { Alert, Button } from "@/components/ui";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { FUTSAL } from "@/utils/sportRules";
import { DiagramField } from "../components/DiagramField";
import { ExerciseFields } from "../components/ExerciseFields";
import { ExerciseTexts } from "../components/ExerciseTexts";
import { CourtBoardEditor } from "../playbook/components/CourtBoardEditor";
import { emptyFrame } from "../playbook/diagramEdits";
import { pictureOf } from "../playbook/movePicture";
import { useDiagramEditor } from "../playbook/useDiagramEditor";
import { followDrawing } from "./drawnMaterials";
import { type ExerciseForm, exerciseProblem, toExerciseInput } from "./exerciseForm";

type DiagramMode = "draw" | "image";

type SavedDiagram = Pick<ExerciseForm, "drawing" | "diagramDocumentId" | "diagramUrl">;

interface ExerciseEditorProps {
	/** The exercise as it opens. */
	readonly initial: ExerciseForm;
	readonly sport: string;
	/** The way back, above the title. */
	readonly back: ReactNode;
	/** What the page is for, under the title. */
	readonly hint?: ReactNode;
	/** The exercise is in a training: its duration, series and pause are asked too. */
	readonly inTraining?: boolean;
	/** Shown, with nothing to change. */
	readonly readOnly?: boolean;
	/** Another reason not to save yet, besides what the form itself lacks. */
	readonly problemOf?: (form: ExerciseForm) => string | null;
	/** Keeps the exercise, with its picture's address. A failure is shown and nothing is lost. */
	readonly onSave: (input: ExerciseInput, diagramUrl: string | null) => Promise<void> | void;
	/** What else can be done, at the foot of the page. */
	readonly footer?: ReactNode;
}

/**
 * An exercise on a page of its own: its diagram, drawn on the court or brought as an image, with its
 * texts under it, and everything else about it beside them. A drawing is saved with its picture,
 * which is what lists, training plans and PDFs show. The library and the training plan both use it.
 */
export function ExerciseEditor({
	initial: opened,
	sport,
	back,
	hint,
	inTraining,
	readOnly = false,
	problemOf,
	onSave,
	footer,
}: ExerciseEditorProps) {
	const futsal = sport === FUTSAL;
	const [initial] = useState(opened);
	const [form, setForm] = useState(initial);
	// The board is a futsal court. An exercise that came with an image opens on it.
	const [mode, setMode] = useState<DiagramMode>(
		futsal && !readOnly && (initial.drawing || !initial.diagramDocumentId) ? "draw" : "image",
	);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const editor = useDiagramEditor([form.drawing ?? emptyFrame()], ([drawing = null]) =>
		setForm((now) => ({
			...now,
			drawing,
			materials: followDrawing(now.materials, now.drawing, drawing),
		})),
	);

	const problem = exerciseProblem(form);
	const message = problemOf?.(form) ?? (problem && t(`coach.library.problem.${problem}`));

	/** What to save as the diagram: the drawing with its picture, or the image. */
	const diagram = async (): Promise<SavedDiagram> => {
		const drawing = mode === "draw" && form.drawing?.items.length ? form.drawing : null;
		if (drawing) return { drawing, ...(await pictureFor(drawing)) };
		// Nothing drawn: a picture of an older drawing goes with it, an image that was there stays.
		if (mode === "draw" && initial.drawing != null) {
			return { drawing: null, diagramDocumentId: null, diagramUrl: null };
		}
		return {
			drawing: null,
			diagramDocumentId: form.diagramDocumentId,
			diagramUrl: form.diagramUrl,
		};
	};

	const pictureFor = async (drawing: DiagramFrame): Promise<Omit<SavedDiagram, "drawing">> => {
		if (form.diagramDocumentId && JSON.stringify(drawing) === JSON.stringify(initial.drawing)) {
			return { diagramDocumentId: form.diagramDocumentId, diagramUrl: form.diagramUrl };
		}
		const picture = await pictureOf(drawing);
		const file = new File([picture], "esquema.png", { type: "image/png" });
		const uploaded = await uploadDiagram(file);
		return { diagramDocumentId: uploaded.documentId, diagramUrl: uploaded.url };
	};

	const save = async () => {
		setBusy(true);
		setError(null);
		try {
			const saved = await diagram();
			await onSave(toExerciseInput({ ...form, ...saved }), saved.diagramUrl);
		} catch (err) {
			setError(errorMessage(err, t("coach.library.errorSave")));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-5">
			{back}
			<div className="flex flex-wrap items-end justify-between gap-3">
				<h1 className="min-w-0 break-words font-display text-4xl font-extrabold leading-none text-navy-ink">
					{form.name || t("coach.library.newTitle")}
				</h1>
				{!readOnly && (
					<Button
						onClick={() => void save()}
						loading={busy}
						loadingText={t("coach.library.saving")}
						disabled={busy || message != null}
					>
						{t("coach.library.save")}
					</Button>
				)}
			</div>
			{hint}
			{message && !readOnly && <p className="text-sm text-status-danger-text">{message}</p>}
			{error && <Alert>{error}</Alert>}

			<fieldset
				disabled={readOnly}
				className="grid min-w-0 grid-cols-1 gap-6 min-[1400px]:grid-cols-[minmax(0,1fr)_30rem]"
			>
				<div className="min-w-0 space-y-6">
					<section aria-label={t("coach.library.diagram.label")} className="space-y-4">
						{futsal && !readOnly && (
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
								{form.diagramUrl && !initial.drawing && !form.drawing?.items.length && (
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
								disabled={busy || readOnly}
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
					disabled={busy || readOnly}
					futsal={futsal}
					inTraining={inTraining}
				/>
			</fieldset>
			{footer}
		</div>
	);
}
