import { useEffect, useState } from "react";
import { createExercise, type ExerciseInput, updateExercise } from "@/api/coachLibrary";
import { Icon } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { ExerciseEditor } from "../library/ExerciseEditor";
import {
	type ExerciseForm,
	emptyExerciseForm,
	sameExercise,
	toExerciseForm,
	toExerciseInput,
	toTemplate,
} from "../library/exerciseForm";
import { type DraftExercise, newKey } from "../plan/utPlan";
import { type SaveChoice, SaveChoiceDialog } from "./SaveChoiceDialog";

interface PlanExerciseEditorProps {
	/** The exercise being edited, or null for a new one. */
	readonly exercise: DraftExercise | null;
	/** The exercise is a library one on its way into the training. */
	readonly adding?: boolean;
	/** The part of the training it is in, or goes in. */
	readonly part: ExerciseForm["part"];
	/** A new exercise starts as a goalkeepers' one (added from the goalkeepers' lane). */
	readonly goalkeeper?: boolean;
	readonly sport: string;
	readonly onSave: (exercise: DraftExercise) => void;
	/** Back to the training, with nothing changed. */
	readonly onBack: () => void;
}

/** A blank exercise for a part, already a goalkeepers' one when added from their lane. */
function newForm(part: ExerciseForm["part"], goalkeeper: boolean): ExerciseForm {
	const form = emptyExerciseForm(part);
	return goalkeeper ? { ...form, details: { ...form.details, goalkeeper: true } } : form;
}

/**
 * An exercise of a training plan on the full exercise page, with its load. A new exercise also goes
 * into the club library. Changing one that came from the library asks where the changes go: this
 * training only, the library, or a new library exercise. The part of the training and the load stay
 * in the training.
 */
export function PlanExerciseEditor({
	exercise,
	adding = false,
	part,
	goalkeeper = false,
	sport,
	onSave,
	onBack,
}: PlanExerciseEditorProps) {
	const readOnly = useReadOnly();
	const [pending, setPending] = useState<{ input: ExerciseInput; url: string | null } | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const source = exercise?.sourceExerciseId ?? null;

	// It takes the place of the plan, which was scrolled to the exercise.
	useEffect(() => {
		window.scrollTo(0, 0);
	}, []);

	const keep = (
		input: ExerciseInput,
		url: string | null,
		from: { id: string; currentVersion: number } | null,
	) =>
		onSave({
			key: exercise?.key ?? newKey(),
			sourceExerciseId: from?.id ?? source,
			sourceVersion: from?.currentVersion ?? exercise?.sourceVersion ?? null,
			content: { ...input, diagramUrl: url },
			...(exercise?.notDone != null && { notDone: exercise.notDone }),
		});

	const inLibrary = (input: ExerciseInput) => createExercise({ ...toTemplate(input), sport });

	const save = async (input: ExerciseInput, url: string | null) => {
		if (!exercise) return keep(input, url, await inLibrary(input));
		// Both sides go through the form, so only a real difference counts as a change.
		const before = toExerciseInput(toExerciseForm(exercise.content));
		if (sameExercise(input, before)) return onSave(exercise);
		if (source && !sameExercise(toTemplate(input), toTemplate(before))) {
			setError(null);
			return setPending({ input, url });
		}
		keep(input, url, null);
	};

	const choose = async (choice: SaveChoice) => {
		if (!pending) return;
		const { input, url } = pending;
		if (choice === "THIS_ONLY" || !source) return keep(input, url, null);
		setBusy(true);
		setError(null);
		try {
			const saved =
				choice === "UPDATE_LIBRARY"
					? await updateExercise(source, toTemplate(input))
					: await inLibrary(input);
			keep(input, url, saved);
		} catch (err) {
			setError(errorMessage(err, t("coach.library.errorSave")));
			setBusy(false);
		}
	};

	const purpose = adding ? "addTitle" : exercise ? "editTitle" : "newTitle";
	return (
		<>
			<ExerciseEditor
				initial={exercise ? toExerciseForm(exercise.content) : newForm(part, goalkeeper)}
				sport={sport}
				inTraining
				readOnly={readOnly}
				back={
					<button
						type="button"
						onClick={onBack}
						className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm text-text-light transition hover:text-primary"
					>
						<Icon name="arrow_back" size={18} />
						{t("coach.plan.exercisePage.back")}
					</button>
				}
				hint={
					<p className="text-sm text-text-light">
						{t(`coach.plan.exercisePage.${purpose}`, { part: t(`coach.library.part.${part}`) })}
						{!exercise && ` ${t("coach.plan.exercisePage.newHint")}`}
					</p>
				}
				onSave={save}
			/>
			{pending && (
				<SaveChoiceDialog
					busy={busy}
					error={error}
					onChoose={(choice) => void choose(choice)}
					onCancel={() => setPending(null)}
				/>
			)}
		</>
	);
}
