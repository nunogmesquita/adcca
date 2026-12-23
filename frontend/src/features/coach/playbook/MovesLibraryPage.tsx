import { useEffect, useState } from "react";
import { fetchMoves, type MoveSummary } from "@/api/coachMoves";
import { SearchField } from "@/components/form/SearchField";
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
import { useReferencial } from "../referencial/useReferencial";
import { MoveTile } from "./components/MoveTile";

/** The club's tactical moves: find one to open, or draw a new one. */
export function MovesLibraryPage() {
	const referencial = useReferencial();
	const [moment, setMoment] = useState("");
	const [query, setQuery] = useState("");
	const [items, setItems] = useState<MoveSummary[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const debouncedQuery = useDebouncedValue(query);

	useEffect(() => {
		let cancelled = false;
		fetchMoves({ moment: moment || undefined, q: debouncedQuery || undefined })
			.then((found) => {
				if (cancelled) return;
				setItems(found);
				setError(null);
			})
			.catch(
				(err) =>
					!cancelled && setError(err instanceof Error ? err.message : t("coach.moves.errorLoad")),
			)
			.finally(() => !cancelled && setLoading(false));
		return () => {
			cancelled = true;
		};
	}, [moment, debouncedQuery]);

	const moments = referencial?.moments ?? [];
	const momentName = (code: string) => moments.find((m) => m.code === code)?.name ?? code;

	return (
		<div className="space-y-5">
			<PageHeader
				title={t("coach.moves.title")}
				subtitle={t("coach.moves.hint")}
				actions={
					<>
						<ButtonLink to="/treinador/biblioteca" variant="outline">
							{t("coach.library.nav")}
						</ButtonLink>
						<CreateButton label={t("coach.moves.add")} to="/treinador/biblioteca/jogadas/nova" />
					</>
				}
			/>

			<div className="flex flex-wrap items-center gap-3">
				<SearchField
					label={t("coach.moves.search")}
					value={query}
					onChange={setQuery}
					placeholder={t("coach.moves.searchPlaceholder")}
					className="w-full sm:max-w-xs"
				/>
				<ChipGroup
					legend={t("coach.moves.fields.moment")}
					hideLegend
					name="moves-moment"
					options={[
						{ value: "", label: t("coach.moves.allMoments") },
						...moments.map((m) => ({ value: m.code, label: m.name })),
					]}
					value={moment}
					onChange={setMoment}
				/>
			</div>

			{error && <Alert>{error}</Alert>}
			{loading && <LoadingState />}
			{!loading && items.length === 0 && !error && (
				<EmptyState
					message={moment || query ? t("coach.moves.emptyFiltered") : t("coach.moves.empty")}
				/>
			)}
			<ul className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
				{items.map((move) => (
					<MoveTile
						key={move.id}
						move={move}
						momentName={momentName(move.moment)}
						to={`/treinador/biblioteca/jogadas/${move.id}`}
					/>
				))}
			</ul>
		</div>
	);
}
