import { useState } from "react";
import { createExercise, deleteExercise, type Exercise, updateExercise } from "@/api/coachLibrary";
import { Alert, Button, ConfirmDialog } from "@/components/ui";
import { useGoBack } from "@/hooks/useGoBack";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { HistoryBackLink } from "../components/HistoryBackLink";
import { ExerciseEditor } from "./ExerciseEditor";
import { emptyExerciseForm, sameName, toExerciseForm } from "./exerciseForm";

const LIBRARY = "/treinador/biblioteca";

interface LibraryExerciseEditorProps {
	/** The exercise being improved, or null for a new one. */
	readonly exercise: Exercise | null;
	/** The exercise a new one starts as a copy of. */
	readonly copyOf: Exercise | null;
	/** The library it is in, or goes in. */
	readonly sport: string;
}

/** Creates, improves or deletes an exercise of the club's library, and goes back to where it was. */
export function LibraryExerciseEditor({ exercise, copyOf, sport }: LibraryExerciseEditorProps) {
	const source = exercise ?? copyOf;
	const goBack = useGoBack(LIBRARY);
	const [confirming, setConfirming] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const remove = async () => {
		if (!exercise) return;
		setConfirming(false);
		setDeleting(true);
		try {
			await deleteExercise(exercise.id);
			goBack();
		} catch (err) {
			setError(errorMessage(err, t("coach.library.errorDelete")));
			setDeleting(false);
		}
	};

	return (
		<ExerciseEditor
			initial={source ? toExerciseForm(source) : emptyExerciseForm()}
			sport={sport}
			back={<HistoryBackLink fallback={LIBRARY} />}
			problemOf={(form) =>
				copyOf && sameName(form.name, copyOf.name)
					? t("coach.library.problem.sameName", { name: copyOf.name })
					: null
			}
			onSave={async (input) => {
				if (exercise) await updateExercise(exercise.id, input);
				else await createExercise({ ...input, sport });
				goBack();
			}}
			footer={
				exercise && (
					<>
						{error && <Alert>{error}</Alert>}
						<div className="flex flex-wrap items-center justify-between gap-3">
							<p className="text-sm text-text-light">
								{t("coach.library.by", {
									author: exercise.lastEditorName ?? t("coach.library.unknownAuthor"),
									date: formatDate(exercise.updatedAt),
								})}
							</p>
							<Button variant="danger" onClick={() => setConfirming(true)} disabled={deleting}>
								{t("coach.library.delete")}
							</Button>
						</div>
						<ConfirmDialog
							open={confirming}
							title={t("coach.library.deleteTitle")}
							message={t("coach.library.deleteBody")}
							confirmLabel={t("coach.library.delete")}
							onCancel={() => setConfirming(false)}
							onConfirm={() => void remove()}
						/>
					</>
				)
			}
		/>
	);
}
