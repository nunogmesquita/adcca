import type { ReactNode } from "react";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import type { FilterDef } from "./useAdminList";

interface AdminFilterBarProps {
	search: string;
	onSearchChange: (v: string) => void;
	searchPlaceholder?: string;
	hasActiveFilters: boolean;
	onClearFilters: () => void;
	filters: FilterDef[];
	filterValues: Record<string, string>;
	onFilterChange: (key: string, value: string) => void;
	filterOptions: Record<string, { value: string; label: string }[]>;
	/** Rows the current filters leave; shown on the button that closes the phone filter sheet. */
	resultCount?: number;
	/** Shown at the end of the bar, on phones too, e.g. the list/photos switch. */
	trailing?: ReactNode;
}

/**
 * Shared filter bar for admin list pages.
 * Renders a FilterBar with dynamically generated FilterSelect children
 * based on the config filters and current list state.
 */
export function AdminFilterBar({
	search,
	onSearchChange,
	searchPlaceholder,
	hasActiveFilters,
	onClearFilters,
	filters,
	filterValues,
	onFilterChange,
	filterOptions,
	resultCount,
	trailing,
}: Readonly<AdminFilterBarProps>) {
	const activeFilterCount = filters.filter(
		(f) => (filterValues[f.key] ?? "") !== (f.defaultValue ?? ""),
	).length;
	return (
		<FilterBar
			search={search}
			onSearchChange={onSearchChange}
			searchPlaceholder={searchPlaceholder}
			hasActiveFilters={hasActiveFilters}
			activeFilterCount={activeFilterCount}
			resultCount={resultCount}
			onClearFilters={onClearFilters}
			trailing={trailing}
		>
			{filters.map((f) => (
				<FilterSelect
					key={f.key}
					label={f.label}
					value={filterValues[f.key] ?? ""}
					onChange={(v) => onFilterChange(f.key, v)}
					options={filterOptions[f.key] ?? f.options ?? []}
					placeholder={f.placeholder}
					id={f.id}
				/>
			))}
		</FilterBar>
	);
}
