import { useParams, useSearchParams } from "react-router";
import { fetchExercise } from "@/api/coachLibrary";
import { Alert, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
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
	const { data, status, error } = useAsync(
		() => fetchExercise(source as string),
		[source],
		source !== null,
	);

	if (status === "error") return <Alert>{errorMessage(error, t("coach.library.errorLoad"))}</Alert>;
	const found = data?.id === source ? data : null;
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
