import { useEffect, useState } from "react";
import type { ExerciseSummary, ExerciseFilters as Filters } from "@/api/coachLibrary";
import { Alert } from "@/components/ui/Alert";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { t } from "@/i18n";
import { ExerciseCard } from "./ExerciseCard";
import { ExerciseFilters } from "./ExerciseFilters";

const SEARCH_DELAY_MS = 250;

interface LibraryPickerProps {
	readonly search: (filters: Filters) => Promise<ExerciseSummary[]>;
	/** Called with the chosen exercise; the picker closes after. */
	readonly onPick: (exercise: ExerciseSummary) => void;
	readonly onClose: () => void;
}

/** Finds an exercise in the club library to copy into a training plan. */
export function LibraryPicker({ search, onPick, onClose }: LibraryPickerProps) {
	const [filters, setFilters] = useState<Filters>({});
	const [items, setItems] = useState<ExerciseSummary[]>([]);
	const [authors, setAuthors] = useState<Map<string, string>>(new Map());
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let current = true;
		const timer = setTimeout(() => {
			search(filters)
				.then((found) => {
					if (!current) return;
					setItems(found);
					setError(null);
					setAuthors((known) => {
						const next = new Map(known);
						for (const e of found)
							if (e.authorId && e.authorName) next.set(e.authorId, e.authorName);
						return next;
					});
				})
				.catch((err) => {
					if (current)
						setError(err instanceof Error ? err.message : t("coach.plan.picker.errorLoad"));
				})
				.finally(() => {
					if (current) setLoading(false);
				});
		}, SEARCH_DELAY_MS);
		return () => {
			current = false;
			clearTimeout(timer);
		};
	}, [filters, search]);

	return (
		<Dialog open onClose={onClose} maxWidth="max-w-3xl" title={t("coach.plan.picker.title")}>
			<div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
				<ExerciseFilters
					filters={filters}
					authors={[...authors].map(([id, name]) => ({ id, name }))}
					onChange={setFilters}
				/>
				{error && <Alert>{error}</Alert>}
				{loading && <p className="text-sm text-text-light">{t("coach.library.loading")}</p>}
				{!loading && !error && items.length === 0 && (
					<EmptyState message={t("coach.library.emptyFiltered")} />
				)}
				<ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
					{items.map((exercise) => (
						<ExerciseCard
							key={exercise.id}
							exercise={exercise}
							actionLabel={t("coach.plan.picker.pick")}
							onAction={onPick}
						/>
					))}
				</ul>
			</div>
		</Dialog>
	);
}
