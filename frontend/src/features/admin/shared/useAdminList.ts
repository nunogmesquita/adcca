import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RowGrouping } from "@/components/table/DataRowList";
import type { ColumnDef } from "@/components/table/DataTable";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { currentListKey, readListState, storeListState } from "./rememberedListState";

// --- Types ---

export interface FilterDef<T = unknown> {
	key: string;
	label: string;
	placeholder: string;
	/** Compute available options from current items */
	getOptions?: (items: T[]) => { value: string; label: string }[];
	/** Static options (e.g. gender) */
	options?: { value: string; label: string }[];
	/** Optional HTML id for the select */
	id?: string;
	/** Value the filter starts with and "clear filters" returns to (default: no filter) */
	defaultValue?: string;
}

export interface AdminListConfig<T, SortField extends string> {
	/** Fetch items from API. Receives optional season string. */
	fetchFn: (season?: string) => Promise<T[]>;
	/** Column definitions for DataTable */
	columns: ColumnDef<SortField>[];
	/** Phone lists: groups rows by status, with what needs action first. */
	grouping?: RowGrouping<SortField, T>;
	/** How to get a sortable string value for a field */
	getSortValue: (item: T, field: SortField) => string;
	/** Map an item to export row (all string values) */
	exportMapper: (item: T) => Record<string, string>;
	/** What the export offers, when it is more than the table's columns. */
	exportColumns?: ExportColumn[];
	/** Filter definitions */
	filters?: FilterDef<T>[];
	/** Custom search match function. Default: name-based search. */
	matchesSearch?: (item: T, query: string) => boolean;
	/** Custom filter match function for each filter key */
	matchesFilter?: (item: T, filterKey: string, filterValue: string) => boolean;
	/** Default sort field */
	defaultSortField: SortField;
	/** Default sort direction */
	defaultSortDir?: "asc" | "desc";
	/** Search placeholder text */
	searchPlaceholder?: string;
	/** Whether this list uses seasons */
	useSeasons?: boolean;
}

export interface AdminListResult<T, SortField extends string> {
	/** The list's own description, for the bar and the table that draw it. */
	config: AdminListConfig<T, SortField>;

	// Data
	items: T[];
	loading: boolean;
	/** Message of the last failed fetch, or null */
	error: string | null;
	/** Seasonal list with no season selected because the backend has no active season */
	noActiveSeason: boolean;
	filtered: T[];
	sorted: T[];
	exportData: Record<string, string>[];
	exportColumns: ExportColumn[];

	// Search
	search: string;
	setSearch: (v: string) => void;

	// Filters
	filterValues: Record<string, string>;
	setFilterValue: (key: string, value: string) => void;
	hasActiveFilters: boolean;
	clearFilters: () => void;
	/** Computed options for dynamic filters */
	filterOptions: Record<string, { value: string; label: string }[]>;

	// Sort
	sortField: SortField;
	sortDir: "asc" | "desc";
	handleSort: (field: SortField) => void;

	// Seasons (optional)
	selectedSeason: string;
	setSelectedSeason: (s: string) => void;

	// Actions
	setItems: React.Dispatch<React.SetStateAction<T[]>>;
	refresh: () => void;
}

// --- Hook ---

export function useAdminList<T extends { id: string }, SortField extends string>(
	config: AdminListConfig<T, SortField>,
): AdminListResult<T, SortField> {
	const [items, setItems] = useState<T[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	// Search, filters and sort come back from this tab's last visit to the same list.
	const [storageKey] = useState(currentListKey);
	const [remembered] = useState(() => readListState(storageKey));
	const [search, setSearch] = useState(() =>
		typeof remembered?.search === "string" ? remembered.search : "",
	);
	const [selectedSeason, setSelectedSeason] = useState("");
	const { status: activeSeasonStatus } = useActiveSeasonStatus();
	const noActiveSeason = !!config.useSeasons && !selectedSeason && activeSeasonStatus === "none";

	// Dynamic filter state: one value per filter key
	const [filterValues, setFilterValues] = useState<Record<string, string>>(() => {
		const initial: Record<string, string> = {};
		const kept = remembered?.filterValues;
		for (const f of config.filters ?? []) {
			const value = kept && typeof kept === "object" ? kept[f.key] : undefined;
			initial[f.key] = typeof value === "string" ? value : (f.defaultValue ?? "");
		}
		return initial;
	});

	// A remembered sort field counts only while the list still has that column.
	const [sortField, setSortField] = useState<SortField>(() => {
		const kept = remembered?.sortField;
		return config.columns.some((c) => c.key === kept)
			? (kept as SortField)
			: config.defaultSortField;
	});
	const [sortDir, setSortDir] = useState<"asc" | "desc">(() =>
		remembered?.sortField !== undefined &&
		config.columns.some((c) => c.key === remembered.sortField) &&
		(remembered.sortDir === "asc" || remembered.sortDir === "desc")
			? remembered.sortDir
			: (config.defaultSortDir ?? "asc"),
	);

	useEffect(() => {
		storeListState(storageKey, { search, filterValues, sortField, sortDir });
	}, [storageKey, search, filterValues, sortField, sortDir]);

	// Fetch. Only the latest request may update the list: when the admin switches season twice
	// quickly, a slower answer for the first season must not land under the second one's label.
	const latestRequest = useRef(0);
	const doFetch = useCallback(
		(season?: string) => {
			const request = ++latestRequest.current;
			const isLatest = () => request === latestRequest.current;
			setLoading(true);
			setError(null);
			config
				.fetchFn(season)
				.then((result) => {
					if (isLatest()) setItems(result);
				})
				.catch((err: unknown) => {
					if (!isLatest()) return;
					setItems([]);
					setError(errorMessage(err, t("common.loadError")));
				})
				.finally(() => {
					if (isLatest()) setLoading(false);
				});
		},
		[config],
	);

	useEffect(() => {
		if (config.useSeasons && !selectedSeason) return;
		doFetch(config.useSeasons ? selectedSeason : undefined);
	}, [selectedSeason, config.useSeasons, doFetch]);

	function refresh() {
		doFetch(config.useSeasons ? selectedSeason : undefined);
	}

	// Sort handler
	function handleSort(field: SortField) {
		if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
		else {
			setSortField(field);
			setSortDir("asc");
		}
	}

	// Filter options (computed from items for dynamic filters)
	const filterOptions = useMemo(() => {
		const result: Record<string, { value: string; label: string }[]> = {};
		for (const f of config.filters ?? []) {
			if (f.options) {
				result[f.key] = f.options;
			} else if (f.getOptions) {
				result[f.key] = f.getOptions(items);
			} else {
				result[f.key] = [];
			}
		}
		return result;
	}, [items, config.filters]);

	// Filtering
	const filtered = useMemo(() => {
		const q = search.toLowerCase().trim();
		return items.filter((item) => {
			// Search
			if (q && config.matchesSearch && !config.matchesSearch(item, q)) return false;
			// Filters
			for (const [key, value] of Object.entries(filterValues)) {
				if (!value) continue;
				if (config.matchesFilter && !config.matchesFilter(item, key, value)) return false;
			}
			return true;
		});
	}, [items, search, filterValues, config]);

	// Sorting
	const sorted = useMemo(() => {
		return [...filtered].sort((a, b) => {
			const cmp = config
				.getSortValue(a, sortField)
				.localeCompare(config.getSortValue(b, sortField), "pt", { numeric: true });
			return sortDir === "asc" ? cmp : -cmp;
		});
	}, [filtered, sortField, sortDir, config]);

	// Export — aligned to `sorted` (the array passed to DataTable as rows) so
	// index i of exportData corresponds to row i.
	const exportData = useMemo(() => sorted.map(config.exportMapper), [sorted, config]);
	const exportColumns: ExportColumn[] = useMemo(
		() => config.exportColumns ?? config.columns.map((c) => ({ key: c.key, label: c.label })),
		[config.columns, config.exportColumns],
	);

	// Filter helpers
	const defaultFilterValue = (key: string) =>
		config.filters?.find((f) => f.key === key)?.defaultValue ?? "";
	const hasActiveFilters = !!(
		search || Object.entries(filterValues).some(([key, v]) => v !== defaultFilterValue(key))
	);

	function clearFilters() {
		setSearch("");
		const cleared: Record<string, string> = {};
		for (const key of Object.keys(filterValues)) cleared[key] = defaultFilterValue(key);
		setFilterValues(cleared);
	}

	// Stable so callers can use it in effects (e.g. a filter pre-selected from the URL).
	const setFilterValue = useCallback((key: string, value: string) => {
		setFilterValues((prev) => ({ ...prev, [key]: value }));
	}, []);

	return {
		config,
		items,
		loading,
		error,
		noActiveSeason,
		filtered,
		sorted,
		exportData,
		exportColumns,
		search,
		setSearch,
		filterValues,
		setFilterValue,
		hasActiveFilters,
		clearFilters,
		filterOptions,
		sortField,
		sortDir,
		handleSort,
		selectedSeason,
		setSelectedSeason,
		setItems,
		refresh,
	};
}
