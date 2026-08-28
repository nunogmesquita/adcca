import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";

interface FilterBarProps {
	/** Search input value */
	search: string;
	onSearchChange: (value: string) => void;
	/** Placeholder for the search input */
	searchPlaceholder?: string;
	/** Whether any filter is active (shows "clear" button) */
	hasActiveFilters: boolean;
	/** Callback to clear all filters */
	onClearFilters: () => void;
	/** Slot for custom filter controls (selects, checkboxes, etc.) */
	children?: ReactNode;
}

/**
 * Shared filter bar for admin list pages.
 * Provides a consistent search input + slot for custom filters + clear button.
 */
export function FilterBar({
	search,
	onSearchChange,
	searchPlaceholder = `${t("common.search")}...`,
	hasActiveFilters,
	onClearFilters,
	children,
}: Readonly<FilterBarProps>) {
	return (
		<div className="mb-4 flex flex-wrap items-start gap-3 rounded-lg border border-border bg-surface p-3">
			<div className="flex min-w-0 flex-1 basis-36 flex-col">
				<label className="mb-1 block text-xs font-medium text-text-light" htmlFor="filter-search">
					{t("filter.searchLabel")}
				</label>
				<input
					id="filter-search"
					type="text"
					value={search}
					onChange={(e) => onSearchChange(e.target.value)}
					placeholder={searchPlaceholder}
					className="w-full rounded-lg border border-border bg-bg-light px-3 py-1.5 text-sm text-on-surface placeholder:text-text-muted focus:border-primary focus:outline-none"
				/>
			</div>
			{children}
			{hasActiveFilters && (
				<div className="flex flex-col">
					{/* Invisible spacer matching the label height of sibling filter controls */}
					<span className="mb-1 block text-xs leading-normal">&nbsp;</span>
					<Button
						variant="ghost"
						size="sm"
						onClick={onClearFilters}
						className="whitespace-nowrap py-1.5 text-sm"
					>
						{t("filter.clearFilters")}
					</Button>
				</div>
			)}
		</div>
	);
}

/** Helper: a standard select filter control to use inside FilterBar */
interface FilterSelectProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	options: { value: string; label: string }[];
	placeholder?: string;
	/** Optional id for the select element (useful for testing) */
	id?: string;
}

export function FilterSelect({
	label,
	value,
	onChange,
	options,
	placeholder = t("common.all"),
	id,
}: Readonly<FilterSelectProps>) {
	return (
		<div className="min-w-0 flex-1 basis-28">
			<label className="mb-1 block text-xs font-medium text-text-light">
				{label}
				<select
					id={id}
					value={value}
					onChange={(e) => onChange(e.target.value)}
					className="mt-1 w-full truncate rounded-lg border border-border bg-bg-light px-3 py-1.5 text-sm font-normal focus:outline-none"
				>
					<option value="">{placeholder}</option>
					{options.map((opt) => (
						<option key={opt.value} value={opt.value}>
							{opt.label}
						</option>
					))}
				</select>
			</label>
		</div>
	);
}
