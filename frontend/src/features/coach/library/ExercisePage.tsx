import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { type Exercise, fetchExercise } from "@/api/coachLibrary";
import { Alert, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { FUTSAL } from "@/utils/sportRules";
import { LibraryExerciseEditor } from "./LibraryExerciseEditor";

/**
 * Creates or improves one library exercise. A new one can start as a copy of another
 * (`?copia=<id>`) and says which library it goes in (`?modalidade=`).
 */
export function ExercisePage() {
	const { exerciseId } = useParams<{ exerciseId: string }>();
	const [params] = useSearchParams();
	const copyOf = params.get("copia");
	const isNew = exerciseId === "novo";
	const source = isNew ? copyOf : (exerciseId ?? null);
	const [loaded, setLoaded] = useState<{ id: string; exercise: Exercise } | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!source) return;
		let cancelled = false;
		setError(null);
		fetchExercise(source)
			.then((exercise) => !cancelled && setLoaded({ id: source, exercise }))
			.catch((err) => !cancelled && setError(errorMessage(err, t("coach.library.errorLoad"))));
		return () => {
			cancelled = true;
		};
	}, [source]);

	if (error) return <Alert>{error}</Alert>;
	const found = source && loaded?.id === source ? loaded.exercise : null;
	if (source && !found) return <LoadingState />;
	return (
		<LibraryExerciseEditor
			key={`${exerciseId}-${copyOf}`}
			exercise={isNew ? null : found}
			copyOf={isNew ? found : null}
			sport={found?.sport ?? params.get("modalidade") ?? FUTSAL}
		/>
	);
}
