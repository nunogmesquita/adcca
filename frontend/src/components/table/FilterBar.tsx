import { Children, type ReactNode, useRef, useState } from "react";
import { SearchField } from "@/components/form/SearchField";
import { Icon } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { choiceClasses } from "@/components/ui/choiceStyles";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { IconButton } from "@/components/ui/IconButton";
import { useActionsFit } from "@/hooks/useActionsFit";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";

/** What the bar needs besides the filters: the narrowest search, the clear button, gaps and edges. */
const SEARCH_MIN = 192;
const CLEAR_BUTTON = 44;
const GAP = 12;
const EDGES = 26;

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
 * It always takes one line. On phones, and wherever the filters don't fit beside the search, only
 * the search stays in the bar and the filters open in a dialog.
 */
export function FilterBar({
	search,
	onSearchChange,
	searchPlaceholder,
	hasActiveFilters,
	activeFilterCount = 0,
	resultCount,
	onClearFilters,
	children,
	trailing,
}: Readonly<FilterBarProps>) {
	const [open, setOpen] = useState(false);
	const isPhone = useIsPhone();
	const barRef = useRef<HTMLDivElement>(null);
	const filtersRef = useRef<HTMLDivElement>(null);
	const trailingRef = useRef<HTMLDivElement>(null);
	const filterCount = Children.toArray(children).length;
	const fits = useActionsFit({
		enabled: !isPhone && filterCount > 0,
		containerRef: barRef,
		besideWidth: () => {
			const trailingWidth = trailingRef.current ? trailingRef.current.offsetWidth + GAP : 0;
			return SEARCH_MIN + GAP + CLEAR_BUTTON + GAP + trailingWidth + EDGES;
		},
		actionsRef: filtersRef,
		signature: String(filterCount),
	});
	const folded = isPhone || (filterCount > 0 && !fits);

	const searchInput = (
		<SearchField
			id="filter-search"
			label={t("filter.searchLabel")}
			showLabel={!folded}
			value={search}
			onChange={onSearchChange}
			placeholder={searchPlaceholder}
			className={folded ? "flex-1" : "min-w-48 flex-[2] basis-72"}
		/>
	);

	if (folded) {
		return (
			<div ref={barRef} className="mb-3 flex items-center gap-2">
				{searchInput}
				{children && (
					<button
						type="button"
						onClick={() => setOpen(true)}
						aria-expanded={open}
						className={choiceClasses(activeFilterCount > 0, "flex shrink-0 items-center gap-1.5")}
					>
						<Icon name="tune" />
						{/* Beside a view switch the search needs the room more than the word does. */}
						<span className={trailing && isPhone ? "sr-only" : ""}>{t("filter.toggle")}</span>
						{activeFilterCount > 0 && (
							<span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-on-navy-fill px-1 text-xs font-semibold text-navy-fill">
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
				{trailing && (
					<div ref={trailingRef} className="shrink-0">
						{trailing}
					</div>
				)}
			</div>
		);
	}

	return (
		<div
			ref={barRef}
			className="mb-4 flex items-end gap-3 rounded-lg border border-border bg-surface p-3"
		>
			{searchInput}
			{filterCount > 0 && (
				<div
					ref={filtersRef}
					className="flex min-w-0 items-end gap-3"
					// The room each filter asks for and the most it takes, times how many there are.
					style={{
						flexGrow: filterCount,
						flexBasis: `${filterCount * 9}rem`,
						maxWidth: `${filterCount * 16.75}rem`,
					}}
				>
					{children}
				</div>
			)}
			{hasActiveFilters ? (
				<IconButton
					icon="filter_alt_off"
					label={t("filter.clearFilters")}
					size="md"
					onClick={onClearFilters}
				/>
			) : (
				// Keeps the button's place, so setting a filter doesn't move the others.
				filterCount > 0 && <span aria-hidden="true" className="w-11 shrink-0" />
			)}
			{trailing && (
				<div ref={trailingRef} className="shrink-0">
					{trailing}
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
		<div className="min-w-24 flex-1 basis-36 md:max-w-64">
			<label className="block">
				<span title={label} className="text-label mb-1 block truncate text-on-surface-variant">
					{label}
				</span>
				<select
					id={id}
					value={value}
					onChange={(e) => onChange(e.target.value)}
					className="form-input truncate"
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
