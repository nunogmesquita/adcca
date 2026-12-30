import { useEffect, useRef, useState } from "react";
import { fetchMoves, type MoveSummary } from "@/api/coachMoves";
import { SearchField } from "@/components/form/SearchField";
import { SelectField } from "@/components/form/SelectField";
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
import { errorMessage } from "@/utils/errorMessage";
import { useReferencial } from "../referencial/useReferencial";
import { MoveTile } from "./components/MoveTile";

/** The club's tactical moves: find one to open, or draw a new one. */
export function MovesLibraryPage() {
	const referencial = useReferencial();
	const [moment, setMoment] = useState("");
	const [query, setQuery] = useState("");
	const [authorId, setAuthorId] = useState("");
	/** Everyone who drew a move seen so far, so picking one does not empty the list of names. */
	const authors = useRef(new Map<string, string>());
	const [items, setItems] = useState<MoveSummary[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const debouncedQuery = useDebouncedValue(query);

	useEffect(() => {
		let cancelled = false;
		fetchMoves({
			moment: moment || undefined,
			q: debouncedQuery || undefined,
			authorId: authorId || undefined,
		})
			.then((found) => {
				if (cancelled) return;
				for (const move of found) {
					if (move.authorId && move.authorName) authors.current.set(move.authorId, move.authorName);
				}
				setItems(found);
				setError(null);
			})
			.catch((err) => !cancelled && setError(errorMessage(err, t("coach.moves.errorLoad"))))
			.finally(() => !cancelled && setLoading(false));
		return () => {
			cancelled = true;
		};
	}, [moment, debouncedQuery, authorId]);

	const moments = referencial?.moments ?? [];
	const momentName = (code: string) => moments.find((m) => m.code === code)?.name ?? code;

	return (
		<div className="space-y-5">
			<PageHeader
				title={t("coach.moves.title")}
				subtitle={t("coach.moves.hint")}
				actions={
					<ButtonLink to="/treinador/biblioteca" variant="outline">
						{t("coach.library.nav")}
					</ButtonLink>
				}
				create={
					<CreateButton label={t("coach.moves.add")} to="/treinador/biblioteca/jogadas/nova" />
				}
			/>

			<div className="flex flex-wrap items-end gap-3">
				<SearchField
					label={t("coach.moves.search")}
					showLabel
					value={query}
					onChange={setQuery}
					placeholder={t("coach.moves.searchPlaceholder")}
					className="w-full sm:max-w-xs"
				/>
				<div className="w-full sm:w-56">
					<SelectField
						label={t("coach.library.author")}
						value={authorId}
						nullable
						nullLabel={t("coach.library.allAuthors")}
						options={[...authors.current]
							.map(([value, label]) => ({ value, label }))
							.sort((a, b) => a.label.localeCompare(b.label, "pt"))}
						onChange={setAuthorId}
					/>
				</div>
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
					message={
						moment || query || authorId ? t("coach.moves.emptyFiltered") : t("coach.moves.empty")
					}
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
