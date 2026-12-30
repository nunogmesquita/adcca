import type { ReactNode } from "react";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import type { AdminListResult, FilterDef } from "./useAdminList";

interface AdminFilterBarProps<T, SortField extends string> {
	list: AdminListResult<T, SortField>;
	/** The filters to offer, for a viewer who does not get all of the list's. */
	filters?: FilterDef<T>[];
	/** Shown at the end of the bar, on phones too, e.g. the list/photos switch. */
	trailing?: ReactNode;
}

/** The search and filters of an admin list, as its config describes them. */
export function AdminFilterBar<T, SortField extends string>({
	list,
	filters = list.config.filters ?? [],
	trailing,
}: Readonly<AdminFilterBarProps<T, SortField>>) {
	const { filterValues, filterOptions } = list;
	const activeFilterCount = filters.filter(
		(f) => (filterValues[f.key] ?? "") !== (f.defaultValue ?? ""),
	).length;
	return (
		<FilterBar
			search={list.search}
			onSearchChange={list.setSearch}
			searchPlaceholder={list.config.searchPlaceholder}
			hasActiveFilters={list.hasActiveFilters}
			activeFilterCount={activeFilterCount}
			resultCount={list.loading ? undefined : list.filtered.length}
			onClearFilters={list.clearFilters}
			trailing={trailing}
		>
			{filters.map((f) => (
				<FilterSelect
					key={f.key}
					label={f.label}
					value={filterValues[f.key] ?? ""}
					onChange={(v) => list.setFilterValue(f.key, v)}
					options={filterOptions[f.key] ?? f.options ?? []}
					placeholder={f.placeholder}
					id={f.id}
				/>
			))}
		</FilterBar>
	);
}
