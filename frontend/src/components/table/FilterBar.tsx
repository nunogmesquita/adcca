import type { ReactNode } from "react";
import { useState } from "react";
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
 * On phones the filters fold behind a toggle, so the list starts near the top of the screen.
 */
export function FilterBar({
	search,
	onSearchChange,
	searchPlaceholder = `${t("common.search")}...`,
	hasActiveFilters,
	onClearFilters,
	children,
}: Readonly<FilterBarProps>) {
	const [open, setOpen] = useState(false);
	return (
		<div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-3">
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
					className="min-h-11 w-full rounded-lg border border-border bg-bg-light px-3 py-1.5 text-sm text-on-surface placeholder:text-text-muted focus:border-primary focus:outline-none md:min-h-0"
				/>
			</div>
			{children && (
				<button
					type="button"
					onClick={() => setOpen((o) => !o)}
					aria-expanded={open}
					className="relative flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-on-surface md:hidden"
				>
					<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
						tune
					</span>
					{t("filter.toggle")}
					{hasActiveFilters && (
						<span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-primary" />
					)}
				</button>
			)}
			{/* Phones: shown only once opened. From md the filters always sit in the bar. */}
			<div className={`${open ? "flex" : "hidden"} w-full flex-wrap gap-3 md:contents`}>
				{children}
				{hasActiveFilters && (
					<Button
						variant="ghost"
						size="sm"
						onClick={onClearFilters}
						className="min-h-11 whitespace-nowrap py-1.5 text-sm md:min-h-0"
					>
						{t("filter.clearFilters")}
					</Button>
				)}
			</div>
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
					className="mt-1 min-h-11 w-full truncate rounded-lg border border-border bg-bg-light px-3 py-1.5 text-sm font-normal focus:border-primary focus:outline-none md:min-h-0"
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
