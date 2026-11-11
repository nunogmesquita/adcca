import { useEffect, useState } from "react";
import { fetchMoves, type MoveSummary } from "@/api/coachMoves";
import { Alert, ButtonLink, CreateButton, EmptyState, PageHeader } from "@/components/ui";
import { t } from "@/i18n";
import { useReferencial } from "../referencial/useReferencial";
import { MoveTile } from "./components/MoveTile";

const SEARCH_DELAY_MS = 250;

/** The club's tactical moves: find one to open, or draw a new one. */
export function MovesLibraryPage() {
	const referencial = useReferencial();
	const [moment, setMoment] = useState("");
	const [query, setQuery] = useState("");
	const [items, setItems] = useState<MoveSummary[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		const timer = setTimeout(() => {
			fetchMoves({ moment: moment || undefined, q: query || undefined })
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
		}, SEARCH_DELAY_MS);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [moment, query]);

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
				<label className="sr-only" htmlFor="moves-q">
					{t("coach.moves.search")}
				</label>
				<input
					id="moves-q"
					type="search"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder={t("coach.moves.searchPlaceholder")}
					className="min-h-11 w-full max-w-xs rounded-lg border border-outline bg-surface px-3 text-base"
				/>
				<fieldset className="flex flex-wrap gap-1.5">
					<legend className="sr-only">{t("coach.moves.fields.moment")}</legend>
					{[{ code: "", name: t("coach.moves.allMoments") }, ...moments].map((m) => (
						<button
							key={m.code || "all"}
							type="button"
							aria-pressed={moment === m.code}
							onClick={() => setMoment(m.code)}
							className={`min-h-10 rounded-full border px-3.5 text-sm ${
								moment === m.code
									? "border-navy bg-navy text-white dark:border-secondary dark:bg-secondary dark:text-navy"
									: "border-outline bg-surface text-on-surface"
							}`}
						>
							{m.name}
						</button>
					))}
				</fieldset>
			</div>

			{error && <Alert>{error}</Alert>}
			{loading && <p className="text-sm text-text-light">{t("coach.moves.loading")}</p>}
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
