import type { ReactNode } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";

interface FilterBarProps {
	/** Search input value */
	search: string;
	onSearchChange: (value: string) => void;
	/** Placeholder for the search input */
	searchPlaceholder?: string;
	/** Whether any filter is active (shows "clear" button) */
	hasActiveFilters: boolean;
	/** How many filters besides search are set; shown on the phone toggle. */
	activeFilterCount?: number;
	/** Rows the current filters leave; labels the button that closes the phone sheet. */
	resultCount?: number;
	/** Callback to clear all filters */
	onClearFilters: () => void;
	/** Slot for custom filter controls (selects, checkboxes, etc.) */
	children?: ReactNode;
	/** Slot at the end of the bar that stays in view on phones too, e.g. a view switch. */
	trailing?: ReactNode;
}

/**
 * Shared filter bar for admin list pages.
 * Provides a consistent search input + slot for custom filters + clear button.
 * On phones only the search stays in the bar; the filters open in a sheet from the bottom edge,
 * so the list starts near the top of the screen.
 */
export function FilterBar({
	search,
	onSearchChange,
	searchPlaceholder = `${t("common.search")}...`,
	hasActiveFilters,
	activeFilterCount = 0,
	resultCount,
	onClearFilters,
	children,
	trailing,
}: Readonly<FilterBarProps>) {
	const [open, setOpen] = useState(false);
	const isPhone = useIsPhone();

	const searchInput = (
		<div className="relative min-w-0 flex-1">
			<span
				className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-text-muted md:hidden"
				aria-hidden="true"
			>
				search
			</span>
			<input
				id="filter-search"
				type="search"
				value={search}
				onChange={(e) => onSearchChange(e.target.value)}
				placeholder={searchPlaceholder}
				className="min-h-11 w-full rounded-lg border border-border bg-bg-light py-1.5 pl-10 pr-3 text-sm text-on-surface placeholder:text-text-muted focus:border-on-surface focus:outline-none md:h-9 md:min-h-0 md:pl-3"
			/>
		</div>
	);

	if (isPhone) {
		return (
			<div className="mb-3 flex items-center gap-2">
				<label className="sr-only" htmlFor="filter-search">
					{t("filter.searchLabel")}
				</label>
				{searchInput}
				{children && (
					<button
						type="button"
						onClick={() => setOpen(true)}
						aria-expanded={open}
						className={`flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-medium ${
							activeFilterCount > 0
								? "border-primary bg-primary/5 text-primary"
								: "border-border bg-surface text-on-surface"
						}`}
					>
						<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
							tune
						</span>
						{t("filter.toggle")}
						{activeFilterCount > 0 && (
							<span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-white">
								<span className="sr-only">, </span>
								{activeFilterCount}
							</span>
						)}
					</button>
				)}
				{children && (
					<Dialog open={open} onClose={() => setOpen(false)} title={t("filter.toggle")}>
						<div className="grid gap-4">{children}</div>
						<DialogFooter>
							<Button onClick={() => setOpen(false)}>
								{resultCount === undefined
									? t("filter.showResults")
									: t("filter.showResultsCount", { count: String(resultCount) })}
							</Button>
							{hasActiveFilters && (
								<Button variant="outline" onClick={onClearFilters}>
									{t("filter.clearFilters")}
								</Button>
							)}
						</DialogFooter>
					</Dialog>
				)}
				{trailing}
			</div>
		);
	}

	return (
		<div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-3">
			<div className="flex min-w-0 flex-1 basis-36 flex-col">
				<label className="mb-1 block text-xs font-medium text-text-light" htmlFor="filter-search">
					{t("filter.searchLabel")}
				</label>
				{searchInput}
			</div>
			{children}
			{hasActiveFilters && (
				<Button
					variant="ghost"
					size="sm"
					onClick={onClearFilters}
					className="whitespace-nowrap md:h-9"
				>
					{t("filter.clearFilters")}
				</Button>
			)}
			{trailing}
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
			<label className="flex flex-col gap-1 text-xs font-medium text-text-light">
				{label}
				<select
					id={id}
					value={value}
					onChange={(e) => onChange(e.target.value)}
					className="min-h-11 w-full truncate rounded-lg border border-border bg-bg-light px-3 py-1.5 text-sm font-normal focus:border-on-surface focus:outline-none md:h-9 md:min-h-0"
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
