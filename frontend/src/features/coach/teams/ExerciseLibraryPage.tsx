import { useCallback, useEffect, useRef, useState } from "react";
import {
	createExercise,
	deleteExercise,
	type Exercise,
	type ExerciseInput,
	type ExerciseSummary,
	type ExerciseFilters as Filters,
	fetchExercise,
	fetchExercises,
	restoreExercise,
	updateExercise,
	uploadDiagram,
} from "@/api/coachLibrary";
import { Alert, Button, EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { ExerciseCard } from "../components/ExerciseCard";
import { ExerciseDialog } from "../components/ExerciseDialog";
import { ExerciseFilters } from "../components/ExerciseFilters";
import { useCoachProfile } from "../profile/CoachProfileContext";

const SEARCH_DELAY_MS = 250;

/** The club's exercise library: find, create and improve exercises that any training can use. */
export function ExerciseLibraryPage() {
	const { profile } = useCoachProfile();
	const [filters, setFilters] = useState<Filters>({});
	const [items, setItems] = useState<ExerciseSummary[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [dialog, setDialog] = useState<{ exercise: Exercise | null } | null>(null);
	const authors = useRef(new Map<string, string>());

	const load = useCallback(async (current: Filters) => {
		try {
			const found = await fetchExercises(current);
			for (const item of found) {
				if (item.authorId && item.authorName) authors.current.set(item.authorId, item.authorName);
			}
			setItems(found);
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.library.errorLoad"));
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		const timer = setTimeout(() => void load(filters), SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [filters, load]);

	const open = async (summary: ExerciseSummary) => {
		try {
			setDialog({ exercise: await fetchExercise(summary.id) });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.library.errorLoad"));
		}
	};

	const close = () => setDialog(null);
	const saved = async (action: Promise<unknown>) => {
		await action;
		close();
		await load(filters);
	};

	const filtered = Boolean(
		filters.q || filters.part || filters.players != null || filters.authorId,
	);
	const authorOptions = [...authors.current].map(([id, name]) => ({ id, name }));

	return (
		<div className="space-y-5">
			<header className="flex flex-wrap items-start justify-between gap-3">
				<div className="max-w-2xl">
					<h1 className="text-2xl font-semibold text-on-surface">{t("coach.library.title")}</h1>
					<p className="mt-1 text-sm text-text-light">{t("coach.library.hint")}</p>
				</div>
				<Button onClick={() => setDialog({ exercise: null })}>{t("coach.library.add")}</Button>
			</header>

			<ExerciseFilters filters={filters} authors={authorOptions} onChange={setFilters} />

			{error && <Alert>{error}</Alert>}
			{loading && <p className="text-sm text-text-light">{t("coach.library.loading")}</p>}
			{!loading && items.length === 0 && !error && (
				<EmptyState
					message={filtered ? t("coach.library.emptyFiltered") : t("coach.library.empty")}
				/>
			)}
			<ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
				{items.map((exercise) => (
					<ExerciseCard
						key={exercise.id}
						exercise={exercise}
						actionLabel={t("coach.library.editTitle")}
						onAction={open}
					/>
				))}
			</ul>

			{dialog && (
				<ExerciseDialog
					key={dialog.exercise ? `${dialog.exercise.id}-${dialog.exercise.currentVersion}` : "new"}
					exercise={dialog.exercise}
					canDelete={dialog.exercise?.authorId === profile?.id}
					upload={uploadDiagram}
					onClose={close}
					onSave={(input: ExerciseInput) =>
						saved(
							dialog.exercise ? updateExercise(dialog.exercise.id, input) : createExercise(input),
						)
					}
					onRestore={async (versionNo) => {
						if (!dialog.exercise) return;
						setDialog({ exercise: await restoreExercise(dialog.exercise.id, versionNo) });
						await load(filters);
					}}
					onDelete={() =>
						dialog.exercise ? saved(deleteExercise(dialog.exercise.id)) : Promise.resolve()
					}
				/>
			)}
		</div>
	);
}
