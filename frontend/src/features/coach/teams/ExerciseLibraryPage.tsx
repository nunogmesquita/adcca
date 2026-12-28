import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
	deleteExercises,
	type ExerciseSummary,
	type ExerciseFilters as Filters,
	fetchExercises,
	setFavourite,
} from "@/api/coachLibrary";
import { TablePaginationFooter, useTablePagination } from "@/components/table/TablePagination";
import {
	Alert,
	Button,
	ButtonLink,
	ConfirmDialog,
	CreateButton,
	EmptyState,
	ICONS,
	LoadingState,
	PageHeader,
} from "@/components/ui";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { InfoMark } from "@/components/ui/InfoMark";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { coachSports, FUTSAL } from "@/utils/sportRules";
import { ExerciseCard } from "../components/ExerciseCard";
import { ExerciseFilters } from "../components/ExerciseFilters";
import { exportExercises } from "../library/exportExercises";
import { withFavourite } from "../library/favourites";
import { fromSearch, toSearch } from "../library/libraryFilters";
import { useCoachProfile } from "../profile/CoachProfileContext";
import { librarySports } from "./teamFeatures";

const PAGE = "/treinador/biblioteca/exercicios";

/**
 * The club's exercise library: find, create and improve exercises that any training can use. Each card
 * has a menu to duplicate or delete it, and a checkbox to do things to several at once.
 */
export function ExerciseLibraryPage() {
	const { profile } = useCoachProfile();
	const navigate = useNavigate();
	const [params, setParams] = useSearchParams();
	// Each planning sport has its own library; a coach of several picks which one to look at.
	const sports = librarySports(coachSports(profile));
	const asked = params.get("modalidade");
	const shown = asked && sports.includes(asked) ? asked : (sports[0] ?? FUTSAL);
	const filters = fromSearch(params);
	const search = JSON.stringify(filters);
	const [items, setItems] = useState<ExerciseSummary[]>([]);
	/** How many the whole library has, known once it is read without filters. */
	const [total, setTotal] = useState<{ sport: string; count: number } | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
	const [deleting, setDeleting] = useState<readonly ExerciseSummary[]>([]);
	const [busy, setBusy] = useState(false);
	const [exporting, setExporting] = useState(false);
	const isPhone = useIsPhone();
	const { visibleCount, pageSize, onPageSizeChange, loadMore } = useTablePagination(items.length);
	const authors = useRef(new Map<string, string>());

	const load = useCallback(async (sport: string, current: Filters) => {
		try {
			const found = await fetchExercises({ ...current, sport });
			for (const item of found) {
				if (item.authorId && item.authorName) authors.current.set(item.authorId, item.authorName);
			}
			setItems(found);
			// What is ticked is always in sight, so nothing hidden by a filter is deleted.
			setSelected((now) => new Set(found.filter((e) => now.has(e.id)).map((e) => e.id)));
			if (Object.keys(current).length === 0) setTotal({ sport, count: found.length });
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.library.errorLoad"));
		} finally {
			setLoading(false);
		}
	}, []);

	const debouncedSearch = useDebouncedValue(search);

	useEffect(() => {
		void load(shown, JSON.parse(debouncedSearch));
	}, [debouncedSearch, shown, load]);

	// Opened with filters already on: the whole library is counted on the side.
	const counted = total?.sport === shown;
	useEffect(() => {
		if (counted || debouncedSearch === "{}") return;
		let cancelled = false;
		fetchExercises({ sport: shown })
			.then((all) => !cancelled && setTotal({ sport: shown, count: all.length }))
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [counted, debouncedSearch, shown]);

	const show = (sport: string, next: Filters) =>
		setParams(toSearch({ ...next, ...(sports.length > 1 && { sport }) }), { replace: true });

	const toggle = (id: string) => {
		const next = new Set(selected);
		if (!next.delete(id)) next.add(id);
		setSelected(next);
	};

	const star = async ({ id }: ExerciseSummary, favourite: boolean) => {
		try {
			await setFavourite(id, favourite);
			setItems((now) => withFavourite(now, id, favourite, filters.favourite));
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.library.favourite.error"));
		}
	};

	const remove = async () => {
		setBusy(true);
		try {
			await deleteExercises(deleting.map((e) => e.id));
			const whole = total && { ...total, count: total.count - deleting.length };
			setTotal(whole);
			setSelected(new Set());
			await load(shown, filters);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.library.errorDelete"));
		} finally {
			setDeleting([]);
			setBusy(false);
		}
	};

	const exportPdf = async (ids: readonly string[]) => {
		setExporting(true);
		setError(null);
		try {
			await exportExercises(ids);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.library.pdf.error"));
		} finally {
			setExporting(false);
		}
	};

	const filtered = search !== "{}";
	const authorOptions = [...authors.current].map(([id, name]) => ({ id, name }));
	const picked = items.filter((e) => selected.has(e.id));
	// Choosing all covers the page in sight, as in the other lists.
	const listed = items.slice(0, visibleCount);
	const everyone = listed.length > 0 && listed.every((e) => selected.has(e.id));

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
							<ButtonLink
								to="/treinador/biblioteca/referencial"
								variant="outline"
								size="icon"
								aria-label={t("coach.referencial.title")}
								title={t("coach.referencial.title")}
							>
								<InfoMark />
							</ButtonLink>
						)}
					</>
				}
				create={
					<CreateButton
						label={t("coach.library.add")}
						to={`${PAGE}/novo?modalidade=${encodeURIComponent(shown)}`}
					/>
				}
			/>

			{sports.length > 1 && (
				<ChipGroup
					legend={t("coach.library.sport")}
					name="library-sport"
					value={shown}
					options={sports.map((value) => ({ value, label: value }))}
					onChange={(sport) => show(sport, filters)}
				/>
			)}
			<ExerciseFilters
				filters={filters}
				authors={authorOptions}
				onChange={(next) => show(shown, next)}
				futsal={shown === FUTSAL}
			/>

			{error && <Alert>{error}</Alert>}
			{loading && <LoadingState />}
			{!loading && items.length === 0 && !error && (
				<EmptyState
					message={filtered ? t("coach.library.emptyFiltered") : t("coach.library.empty")}
				/>
			)}
			{items.length > 0 && (
				<div className="sticky top-0 z-20 -mx-4 flex min-h-14 flex-wrap items-center justify-between gap-3 bg-bg-light/95 px-4 py-2 backdrop-blur">
					<div className="flex items-center gap-3">
						<p className="text-base font-semibold text-on-surface" aria-live="polite">
							{picked.length > 0
								? countText("selected", picked.length)
								: filtered && counted
									? t("coach.library.totalOf", {
											count: String(items.length),
											total: String(total.count),
										})
									: countText("total", items.length)}
						</p>
						{!everyone && (
							<Button
								variant="link"
								size="sm"
								onClick={() => setSelected(new Set(listed.map((e) => e.id)))}
							>
								{t("coach.library.selectAll")}
							</Button>
						)}
						{picked.length > 0 && (
							<Button variant="link" size="sm" onClick={() => setSelected(new Set())}>
								{t("coach.library.selectNone")}
							</Button>
						)}
					</div>
					{picked.length > 0 && (
						<div className="flex items-center gap-2">
							<Button
								variant="outline"
								loading={exporting}
								loadingText={t("coach.library.pdf.preparing")}
								disabled={exporting}
								onClick={() => void exportPdf(picked.map((e) => e.id))}
							>
								{t("coach.library.pdf.downloadSelected")}
							</Button>
							<Button variant="destructive" onClick={() => setDeleting(picked)}>
								{t("coach.library.deleteSelected", { count: String(picked.length) })}
							</Button>
						</div>
					)}
				</div>
			)}
			<ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
				{listed.map((exercise) => (
					<ExerciseCard
						key={exercise.id}
						exercise={exercise}
						actionLabel={t("coach.library.editTitle")}
						onAction={({ id }) => navigate(`${PAGE}/${id}`)}
						onFavourite={(e, favourite) => void star(e, favourite)}
						selection={{
							selected: selected.has(exercise.id),
							onToggle: () => toggle(exercise.id),
						}}
						menu={[
							{
								key: "duplicate",
								label: t("coach.library.duplicate"),
								icon: ICONS.duplicate,
								onSelect: () => navigate(`${PAGE}/novo?copia=${exercise.id}`),
							},
							{
								key: "pdf",
								label: t("coach.library.pdf.download"),
								icon: ICONS.download,
								disabled: exporting,
								onSelect: () => void exportPdf([exercise.id]),
							},
							{
								key: "delete",
								label: t("coach.library.delete"),
								icon: ICONS.delete,
								variant: "danger",
								onSelect: () => setDeleting([exercise]),
							},
						]}
					/>
				))}
			</ul>
			{items.length > 0 && (
				<TablePaginationFooter
					visibleCount={visibleCount}
					total={items.length}
					pageSize={pageSize}
					onLoadMore={loadMore}
					onPageSizeChange={onPageSizeChange}
					compact={isPhone}
				/>
			)}

			<ConfirmDialog
				open={deleting.length > 0}
				title={
					deleting.length === 1
						? t("coach.library.deleteOne", { name: deleting[0]?.name ?? "" })
						: t("coach.library.deleteSeveral", { count: String(deleting.length) })
				}
				message={t(
					deleting.length === 1 ? "coach.library.deleteBody" : "coach.library.deleteSeveralBody",
				)}
				confirmLabel={
					deleting.length === 1
						? t("coach.library.delete")
						: t("coach.library.deleteSelected", { count: String(deleting.length) })
				}
				variant="danger"
				loading={busy}
				onConfirm={() => void remove()}
				onCancel={() => setDeleting([])}
			/>
		</div>
	);
}

const countText = (what: "total" | "selected", count: number) =>
	count === 1
		? t(`coach.library.${what}One`)
		: t(`coach.library.${what}`, { count: String(count) });
