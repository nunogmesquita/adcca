import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
	type ExerciseSummary,
	type ExerciseFilters as Filters,
	fetchExercises,
} from "@/api/coachLibrary";
import {
	Alert,
	ButtonLink,
	CreateButton,
	EmptyState,
	LoadingState,
	PageHeader,
} from "@/components/ui";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { t } from "@/i18n";
import { coachSports, FUTSAL } from "@/utils/sportRules";
import { ExerciseCard } from "../components/ExerciseCard";
import { ExerciseFilters } from "../components/ExerciseFilters";
import { useCoachProfile } from "../profile/CoachProfileContext";
import { librarySports } from "./teamFeatures";

/** The club's exercise library: find, create and improve exercises that any training can use. */
export function ExerciseLibraryPage() {
	const { profile } = useCoachProfile();
	const navigate = useNavigate();
	// Each planning sport has its own library; a coach of several picks which one to look at.
	const sports = librarySports(coachSports(profile));
	const [sport, setSport] = useState(sports[0] ?? FUTSAL);
	const [filters, setFilters] = useState<Filters>({});
	const shown = sports.includes(sport) ? sport : (sports[0] ?? FUTSAL);
	const [items, setItems] = useState<ExerciseSummary[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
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

	const debouncedFilters = useDebouncedValue(filters);

	useEffect(() => {
		void load({ ...debouncedFilters, sport: shown });
	}, [debouncedFilters, shown, load]);

	const filtered = Boolean(
		filters.q || filters.players != null || filters.authorId || filters.principle,
	);
	const authorOptions = [...authors.current].map(([id, name]) => ({ id, name }));

	return (
		<div className="space-y-5">
			<PageHeader
				title={t("coach.library.title")}
				subtitle={t("coach.library.hint")}
				actions={
					<>
						{/* Jogadas are drawn on a futsal court and feed the futsal caderno. */}
						{shown === FUTSAL && (
							<ButtonLink to="/treinador/biblioteca/jogadas" variant="outline">
								{t("coach.moves.nav")}
							</ButtonLink>
						)}
						{shown === FUTSAL && (
							<ButtonLink to="/treinador/biblioteca/referencial" variant="outline">
								{t("coach.referencial.title")}
							</ButtonLink>
						)}
						<CreateButton
							label={t("coach.library.add")}
							to={`/treinador/biblioteca/exercicios/novo?modalidade=${encodeURIComponent(shown)}`}
						/>
					</>
				}
			/>

			{sports.length > 1 && (
				<ChipGroup
					legend={t("coach.library.sport")}
					name="library-sport"
					value={shown}
					options={sports.map((value) => ({ value, label: value }))}
					onChange={setSport}
				/>
			)}
			<ExerciseFilters
				filters={filters}
				authors={authorOptions}
				onChange={setFilters}
				futsal={shown === FUTSAL}
			/>

			{error && <Alert>{error}</Alert>}
			{loading && <LoadingState />}
			{!loading && items.length === 0 && !error && (
				<EmptyState
					message={filtered ? t("coach.library.emptyFiltered") : t("coach.library.empty")}
				/>
			)}
			<ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
				{items.map((exercise) => (
					<ExerciseCard
						key={exercise.id}
						exercise={exercise}
						actionLabel={t("coach.library.editTitle")}
						onAction={({ id }) => navigate(`/treinador/biblioteca/exercicios/${id}`)}
					/>
				))}
			</ul>
		</div>
	);
}
