import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ActionMenu, Button, Dialog, ICONS, Icon, type MenuAction } from "@/components/ui";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { BULK_REMOVE_TEXTS, BulkDeleteDialog, type BulkRemoveKind } from "./BulkDeleteDialog";
import { DataRowList, type RowGrouping } from "./DataRowList";
import { type ExportColumn, ExportDialog, type ExportSubset, printTable } from "./ExportDialog";
import { useListToolsRegistry } from "./ListTools";
import { ROW_LINK_CONTENT, RowLink } from "./RowLink";
import { resultCountLabel } from "./resultCountLabel";
import { SelectionBar } from "./SelectionBar";
import { TablePaginationFooter, useTablePagination } from "./TablePagination";

/**
 * Where a column sits on a phone card. Without one it is a labelled value in the card's grid.
 * - title: the card's heading (defaults to the first column)
 * - badge: next to the title, e.g. a status
 * - subtitle: muted line under the title, e.g. the guardian
 * - amount: right of the subtitle, emphasised, e.g. a total
 * - meta: small values on the last line, for self-explanatory ones such as a date
 * - hidden: left off the card
 */
export type CardRole = "title" | "badge" | "subtitle" | "amount" | "meta" | "hidden";

export interface ColumnDef<K extends string> {
	key: K;
	label: string;
	toggleable?: boolean; // false = always visible (pinned)
	defaultVisible?: boolean;
	card?: CardRole;
	/** Low-priority columns start hidden below laptop width; the column picker brings them back. */
	priority?: "low";
}

const STICKY = "max-lg:sticky max-lg:z-[1]";

/** Opaque cell backgrounds for sticky cells, matching the row's selected and hover tints. */
function stickyBg(selected: boolean): string {
	return selected
		? "bg-[color-mix(in_srgb,var(--color-primary)_5%,var(--color-surface))]"
		: "bg-surface group-hover:bg-bg-light";
}

/** Below Tailwind's `lg`: tablets and phones, where low-priority columns start hidden. */
const NARROW_QUERY = "(max-width: 1023px)";

function startsNarrow(): boolean {
	return typeof window !== "undefined" && typeof window.matchMedia === "function"
		? window.matchMedia(NARROW_QUERY).matches
		: false;
}

interface DataTableProps<K extends string, R extends { id: string }> {
	columns: ColumnDef<K>[];
	rows: R[];
	renderCell: (row: R, key: K) => React.ReactNode;
	sortField: K;
	sortDir: "asc" | "desc";
	onSort: (key: K) => void;
	/** Opens a row in place, for rows that open a dialog. Rows with a page use [rowHref]. */
	onRowClick?: (row: R) => void;
	/**
	 * The page a row opens. Rows become real links: Ctrl/⌘-click, middle click and right-click
	 * open them in a new tab.
	 */
	rowHref?: (row: R) => string | undefined;
	exportTitle: string;
	exportColumns: ExportColumn[];
	exportData: Record<string, string>[];
	/** Optional ways to narrow the export to some rows, e.g. by sport or by person. */
	exportSubsets?: ExportSubset[];
	/** Plural noun for the rows, e.g. "encomendas"; used in the result count and bulk dialogs. */
	entityLabel: string;
	/** Rows before filtering. When it differs from `rows.length` the count reads "N de T". */
	totalCount?: number;
	onBulkDelete?: (ids: Set<string>) => void | Promise<void>;
	/** Whether [onBulkDelete] deletes or archives the rows; only changes the wording. */
	bulkRemoveKind?: BulkRemoveKind;
	/**
	 * Page-specific bulk actions, most used first. Print, export and delete are added after them.
	 */
	bulkActions?: (selectedIds: Set<string>, clearSelection: () => void) => MenuAction[];
	/** Phone only: groups the rows by status, with what needs action first. */
	grouping?: RowGrouping<K, R>;
	readOnly?: boolean;
}

/**
 * Sortable, selectable list with column picking, print and export.
 *
 * - Phones: thin two-line rows, optionally grouped by status (see DataRowList).
 * - Tablets: a real table that keeps every column readable and scrolls sideways in its frame.
 * - Laptops: a fixed-layout table that fits the width, with resizable columns.
 */
export function DataTable<K extends string, R extends { id: string }>({
	columns,
	rows,
	renderCell,
	sortField,
	sortDir,
	onSort,
	onRowClick,
	rowHref,
	exportTitle,
	exportColumns,
	exportData,
	exportSubsets,
	entityLabel,
	totalCount,
	onBulkDelete,
	bulkRemoveKind = "delete",
	bulkActions,
	readOnly = false,
	grouping,
}: Readonly<DataTableProps<K, R>>) {
	const selectable = !readOnly && (onBulkDelete !== undefined || bulkActions !== undefined);
	const deletable = !readOnly && onBulkDelete !== undefined;
	const isPhone = useIsPhone();
	const registry = useListToolsRegistry();
	const toggleableColumns = columns.filter((c) => c.toggleable !== false);
	const pinnedColumns = columns.filter((c) => c.toggleable === false);

	const [visibleCols, setVisibleCols] = useState<Set<K>>(() => {
		const narrow = startsNarrow();
		return new Set(
			toggleableColumns
				.filter((c) => c.defaultVisible !== false && !(narrow && c.priority === "low"))
				.map((c) => c.key),
		);
	});
	const [showColFilter, setShowColFilter] = useState(false);
	const navigate = useNavigate();
	/** Opens a row: its page when it has one, else the page's own handler. */
	const openRow = (row: R) => {
		const href = rowHref?.(row);
		if (href) navigate(href);
		else onRowClick?.(row);
	};
	const [colWidths, setColWidths] = useState<Record<string, number>>({});
	const resizingRef = useRef<{
		key: string;
		startX: number;
		startWidth: number;
		minWidth: number;
	} | null>(null);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	// Phones: checkboxes show only in selection mode, entered by a long press or the menu.
	const [selecting, setSelecting] = useState(false);
	const [showBulkDelete, setShowBulkDelete] = useState(false);
	const [hoveredId, setHoveredId] = useState<string | null>(null);
	const [showExport, setShowExport] = useState(false);
	const [showSort, setShowSort] = useState(false);

	const { visibleCount, pageSize, onPageSizeChange, loadMore } = useTablePagination(rows.length);

	// A selection only covers rows that are listed. When the rows change (a filter, a search, a
	// reload), drop ids that are gone, so bulk actions and export never act on rows the admin can
	// no longer see.
	useEffect(() => {
		setSelectedIds((prev) => {
			if (prev.size === 0) return prev;
			const listed = new Set(rows.map((r) => r.id));
			const kept = new Set([...prev].filter((id) => listed.has(id)));
			return kept.size === prev.size ? prev : kept;
		});
	}, [rows]);

	const visibleColumns = [
		...pinnedColumns,
		...toggleableColumns.filter((c) => visibleCols.has(c.key)),
	];

	function onResizeStart(e: React.MouseEvent, key: string, thEl: HTMLElement) {
		e.preventDefault();
		e.stopPropagation();
		// Measure the header's natural content width (button text + sort indicator + padding)
		// to prevent resizing below the header label size.
		const headerBtn = thEl.querySelector("button");
		const headerContentWidth = headerBtn ? headerBtn.scrollWidth : 0;
		const thStyle = getComputedStyle(thEl);
		const paddingX = parseFloat(thStyle.paddingLeft) + parseFloat(thStyle.paddingRight);
		// Add padding + a small buffer for the resize handle
		const minHeaderWidth = Math.max(60, headerContentWidth + paddingX + 8);
		resizingRef.current = {
			key,
			startX: e.clientX,
			startWidth: thEl.offsetWidth,
			minWidth: minHeaderWidth,
		};
		function onMouseMove(ev: MouseEvent) {
			const r = resizingRef.current;
			if (!r) return;
			setColWidths((prev) => ({
				...prev,
				[r.key]: Math.max(r.minWidth, r.startWidth + ev.clientX - r.startX),
			}));
		}
		function onMouseUp() {
			resizingRef.current = null;
			document.removeEventListener("mousemove", onMouseMove);
			document.removeEventListener("mouseup", onMouseUp);
		}
		document.addEventListener("mousemove", onMouseMove);
		document.addEventListener("mouseup", onMouseUp);
	}

	function toggleColumn(key: K) {
		setVisibleCols((prev) => {
			const next = new Set(prev);
			if (next.has(key)) {
				if (next.size > 1) next.delete(key);
			} else {
				next.add(key);
			}
			return next;
		});
	}

	function toggleSelect(id: string) {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	function toggleSelectAll() {
		const pageIds = rows.slice(0, visibleCount).map((r) => r.id);
		const allSelected = pageIds.every((id) => selectedIds.has(id));
		setSelectedIds(allSelected ? new Set() : new Set(pageIds));
	}

	async function handleBulkDelete() {
		setShowBulkDelete(false);
		// Clear the selection only once the deletion went through, so a failure leaves it in place.
		await onBulkDelete?.(selectedIds);
		clearSelection();
	}

	function selectMany(ids: string[], selected: boolean) {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			for (const id of ids) {
				if (selected) next.add(id);
				else next.delete(id);
			}
			return next;
		});
	}

	function startSelecting(id?: string) {
		setSelecting(true);
		if (id) setSelectedIds((prev) => new Set(prev).add(id));
	}

	// exportData[i] corresponds to rows[i]. Key each export row by its row id so a
	// selection maps to the right export rows regardless of any reordering, and
	// without the previous O(n^2) indexOf scan.
	const exportById = new Map<string, Record<string, string>>();
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i];
		const exportRow = exportData[i];
		if (row && exportRow) exportById.set(row.id, exportRow);
	}
	const activeExportData =
		selectedIds.size > 0
			? rows
					.filter((r) => selectedIds.has(r.id))
					.map((r) => exportById.get(r.id))
					.filter((d): d is Record<string, string> => d !== undefined)
			: exportData;

	function handlePrint() {
		// Phones have no column picker, so a phone prints the list's usual columns, not just the card's.
		const visibleExportCols = exportColumns.filter((c) =>
			isPhone
				? defaultExportCols.includes(c.key as K)
				: visibleCols.has(c.key as K) || pinnedColumns.some((p) => p.key === c.key),
		);
		printTable(exportTitle, visibleExportCols, activeExportData);
	}

	function clearSelection() {
		setSelecting(false);
		setSelectedIds(new Set());
	}

	const listedIds = rows.slice(0, visibleCount).map((r) => r.id);
	const allListedSelected = listedIds.length > 0 && listedIds.every((id) => selectedIds.has(id));
	const selectionSuffix = selectedIds.size > 0 ? ` (${selectedIds.size})` : "";
	const printLabel = `${t("table.print")}${selectionSuffix}`;
	const exportLabel = `${t("table.export")}${selectionSuffix}`;

	const resultLabel = resultCountLabel(rows.length, totalCount, entityLabel);

	const phoneTools: MenuAction[] = [
		{ key: "sort", label: t("table.sortBy"), icon: "swap_vert", onSelect: () => setShowSort(true) },
		...(selectable && !selecting
			? [
					{
						key: "select",
						label: t("table.select"),
						icon: "checklist",
						onSelect: () => startSelecting(),
					},
				]
			: []),
		{ key: "print", label: printLabel, icon: "print", onSelect: handlePrint },
		{ key: "export", label: exportLabel, icon: "download", onSelect: () => setShowExport(true) },
	];
	const phoneToolsRef = useRef(phoneTools);
	phoneToolsRef.current = phoneTools;
	useEffect(() => {
		if (!registry || !isPhone) return;
		registry.register({ actions: () => phoneToolsRef.current, summary: resultLabel });
		return () => registry.register(null);
	}, [registry, isPhone, resultLabel]);

	const selectionActions: MenuAction[] = [
		...(bulkActions?.(selectedIds, clearSelection) ?? []),
		...(deletable
			? [
					{
						key: "delete",
						label: t(BULK_REMOVE_TEXTS[bulkRemoveKind].menu),
						icon: BULK_REMOVE_TEXTS[bulkRemoveKind].icon,
						variant: "danger" as const,
						onSelect: () => setShowBulkDelete(true),
					},
				]
			: []),
	];

	// Tablets scroll the table sideways; the checkbox and first column stay put so a row stays
	// recognisable. The first column's edge gets a hairline so scrolled cells pass under it.
	const stickyFirst = `${STICKY} ${selectable ? "max-lg:left-10" : "max-lg:left-0"} max-lg:shadow-[1px_0_0_var(--color-border)]`;

	const columnPicker = (
		<div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
			{toggleableColumns.map((col) => (
				<button
					key={col.key}
					type="button"
					onClick={() => toggleColumn(col.key)}
					aria-pressed={visibleCols.has(col.key)}
					className={`flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-left text-xs transition pointer-coarse:min-h-11 pointer-coarse:text-sm ${
						visibleCols.has(col.key)
							? "bg-primary/10 font-medium text-primary"
							: "text-text-light hover:bg-bg-light"
					}`}
				>
					<span className="flex w-3.5 justify-center">
						{visibleCols.has(col.key) && <Icon name={ICONS.check} size={14} />}
					</span>
					{col.label}
				</button>
			))}
		</div>
	);

	const defaultExportCols = [
		...pinnedColumns.map((c) => c.key),
		...toggleableColumns.filter((c) => c.defaultVisible !== false).map((c) => c.key),
	];

	return (
		<div>
			{/* Results bar: the count, then the list tools. On a phone inside a list page, the page
			    header shows both instead. */}
			{!(isPhone && registry) && (
				<div className="relative mb-3 flex items-center gap-2">
					{!isPhone && (
						<Button
							variant="outline"
							size="sm"
							onClick={() => setShowColFilter(!showColFilter)}
							aria-expanded={showColFilter}
							aria-label={t("table.columns")}
							title={t("table.columns")}
						>
							<Icon name="view_column" size={16} />
						</Button>
					)}
					<p className="min-w-0 flex-1 truncate text-sm text-text-light" aria-live="polite">
						{resultLabel}
					</p>
					{isPhone ? (
						<ActionMenu label={t("table.listTools")} actions={phoneTools} />
					) : (
						<>
							<Button
								variant="outline"
								size="sm"
								onClick={() => {
									setShowColFilter(false);
									handlePrint();
								}}
							>
								{printLabel}
							</Button>
							<Button
								variant="outline"
								size="sm"
								onClick={() => {
									setShowColFilter(false);
									setShowExport(true);
								}}
							>
								{exportLabel}
							</Button>
						</>
					)}
					{showColFilter && !isPhone && (
						<>
							<button
								type="button"
								className="fixed inset-0 z-0 cursor-default"
								onClick={() => setShowColFilter(false)}
								aria-label={t("table.closeMenu")}
								tabIndex={-1}
							/>
							<div className="absolute left-0 top-full z-10 mt-1 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface p-2 shadow-lg">
								{columnPicker}
							</div>
						</>
					)}
				</div>
			)}
			{isPhone && (
				<Dialog open={showSort} onClose={() => setShowSort(false)} title={t("table.sortBy")}>
					<SortOptions
						columns={columns.filter((c) => c.defaultVisible !== false)}
						sortField={sortField}
						sortDir={sortDir}
						onSort={onSort}
					/>
				</Dialog>
			)}
			{selectable && (selectedIds.size > 0 || (isPhone && selecting)) && (
				<SelectionBar
					count={selectedIds.size}
					allSelected={allListedSelected}
					onToggleAll={toggleSelectAll}
					onClear={clearSelection}
					actions={selectionActions}
				/>
			)}

			{rows.length === 0 ? (
				<p className="mt-4 text-sm text-text-light">{t("table.noResults")}</p>
			) : isPhone ? (
				<DataRowList
					columns={visibleColumns}
					rows={rows.slice(0, visibleCount)}
					renderCell={renderCell}
					onRowClick={rowHref || onRowClick ? openRow : undefined}
					selectable={selectable}
					selecting={selecting}
					selectedIds={selectedIds}
					onToggleSelect={toggleSelect}
					onSelectMany={selectMany}
					onStartSelecting={startSelecting}
					grouping={grouping}
				/>
			) : (
				<div className="overflow-x-auto rounded-xl border border-border bg-surface">
					<table className="w-full min-w-max text-start text-sm lg:min-w-0 lg:table-fixed">
						<thead className="border-b border-border bg-bg-light">
							<tr>
								{selectable && (
									<th className={`w-10 px-3 py-3 ${STICKY} bg-bg-light max-lg:left-0`}>
										<input
											type="checkbox"
											checked={
												rows.slice(0, visibleCount).length > 0 &&
												rows.slice(0, visibleCount).every((r) => selectedIds.has(r.id))
											}
											onChange={toggleSelectAll}
											aria-label={t("table.selectAll")}
											className="cursor-pointer pointer-coarse:h-5 pointer-coarse:w-5"
										/>
									</th>
								)}
								{visibleColumns.map((col, i) => (
									<th
										key={col.key}
										style={
											colWidths[col.key]
												? { width: colWidths[col.key], minWidth: colWidths[col.key] }
												: undefined
										}
										className={`relative select-none px-4 py-3 font-medium text-text-light ${
											i === 0 ? `${stickyFirst} bg-bg-light` : ""
										}`}
									>
										<button
											type="button"
											className="cursor-pointer hover:text-on-surface"
											onClick={() => onSort(col.key)}
										>
											{col.label}
											{sortField === col.key && (
												<Icon
													name={sortDir === "asc" ? ICONS.sortAscending : ICONS.sortDescending}
													size={14}
													className="ml-1 align-middle"
												/>
											)}
										</button>
										<span
											aria-hidden="true"
											className="absolute right-0 top-0 hidden h-full w-1 cursor-col-resize hover:bg-primary/40 lg:block"
											onMouseDown={(e) =>
												onResizeStart(e, col.key, e.currentTarget.closest("th") as HTMLElement)
											}
										/>
									</th>
								))}
								{deletable && <th className="w-10" />}
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{rows.slice(0, visibleCount).map((row) => (
								<tr
									key={row.id}
									className={`group cursor-pointer hover:bg-bg-light ${selectedIds.has(row.id) ? "bg-primary/5" : ""}`}
									onClick={rowHref?.(row) ? undefined : () => onRowClick?.(row)}
									onKeyDown={(e) => e.key === "Enter" && openRow(row)}
									onMouseEnter={() => setHoveredId(row.id)}
									onMouseLeave={() => setHoveredId(null)}
									tabIndex={0}
								>
									{selectable && (
										<td
											className={`w-10 px-3 py-3 ${STICKY} max-lg:left-0 ${stickyBg(selectedIds.has(row.id))}`}
											onClick={(e) => e.stopPropagation()}
											onKeyDown={(e) => {
												if (e.key === "Enter") e.stopPropagation();
											}}
										>
											<input
												type="checkbox"
												checked={selectedIds.has(row.id)}
												onChange={() => toggleSelect(row.id)}
												aria-label={t("table.selectRow")}
												className="cursor-pointer pointer-coarse:h-5 pointer-coarse:w-5"
											/>
										</td>
									)}
									{visibleColumns.map((col, i) => (
										<td
											key={col.key}
											className={`max-w-80 truncate px-4 py-3 text-on-surface lg:max-w-none ${
												// The first cell is only sticky below lg; above it must still be positioned,
												// or its RowLink would stretch over the whole table and capture every row's clicks.
												i === 0
													? `${stickyFirst} lg:relative ${stickyBg(selectedIds.has(row.id))}`
													: "relative"
											}`}
										>
											{rowHref?.(row) ? (
												<>
													<RowLink to={rowHref(row) as string} />
													<div className={`truncate ${ROW_LINK_CONTENT}`}>
														{renderCell(row, col.key)}
													</div>
												</>
											) : (
												renderCell(row, col.key)
											)}
										</td>
									))}
									{deletable && (
										<td className="w-10 px-2 py-3 text-center">
											<button
												type="button"
												onClick={(e) => {
													e.stopPropagation();
													setSelectedIds(new Set([row.id]));
													setShowBulkDelete(true);
												}}
												className={`flex cursor-pointer items-center text-text-light hover:text-status-danger-text hover:opacity-100 focus-visible:opacity-100 ${
													hoveredId === row.id
														? "opacity-80"
														: "opacity-0 [@media(hover:none)]:opacity-80"
												}`}
												title={t("table.deleteTitle")}
												aria-label={t("table.deleteTitle")}
											>
												<Icon name="delete" />
											</button>
										</td>
									)}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}

			{/* Room for the selection bar docked over the bottom of a phone screen. */}
			{isPhone && selectable && (selectedIds.size > 0 || selecting) && (
				<div aria-hidden="true" className="h-32" />
			)}

			<TablePaginationFooter
				visibleCount={visibleCount}
				total={rows.length}
				pageSize={pageSize}
				onLoadMore={loadMore}
				onPageSizeChange={onPageSizeChange}
				compact={isPhone}
			/>

			{showBulkDelete && (
				<BulkDeleteDialog
					count={selectedIds.size}
					entityLabel={entityLabel}
					kind={bulkRemoveKind}
					onConfirm={handleBulkDelete}
					onCancel={() => setShowBulkDelete(false)}
				/>
			)}
			{showExport && (
				<ExportDialog
					title={exportTitle}
					columns={exportColumns}
					defaultSelected={defaultExportCols}
					pinnedColumns={pinnedColumns.map((c) => c.key)}
					data={activeExportData}
					subsets={exportSubsets}
					onClose={() => setShowExport(false)}
				/>
			)}
		</div>
	);
}

/** The phone sort sheet: one row per column, then the direction. */
function SortOptions<K extends string>({
	columns,
	sortField,
	sortDir,
	onSort,
}: Readonly<{
	columns: ColumnDef<K>[];
	sortField: K;
	sortDir: "asc" | "desc";
	onSort: (key: K) => void;
}>) {
	return (
		<div>
			<fieldset>
				<legend className="sr-only">{t("table.sortBy")}</legend>
				<div className="-mx-2">
					{columns.map((col) => (
						<label
							key={col.key}
							className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 text-base text-on-surface hover:bg-bg-light"
						>
							<input
								type="radio"
								name="sort-field"
								checked={sortField === col.key}
								onChange={() => onSort(col.key)}
								className="h-5 w-5 cursor-pointer accent-primary"
							/>
							{col.label}
						</label>
					))}
				</div>
			</fieldset>
			<fieldset className="mt-4 grid grid-cols-2 gap-2">
				<legend className="sr-only">{t("table.sortDirection")}</legend>
				{(["asc", "desc"] as const).map((dir) => (
					<button
						key={dir}
						type="button"
						aria-pressed={sortDir === dir}
						onClick={() => sortDir !== dir && onSort(sortField)}
						className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold ${
							sortDir === dir
								? "border-primary bg-primary/5 text-primary"
								: "border-border bg-surface text-on-surface"
						}`}
					>
						<Icon name={dir === "asc" ? "arrow_upward" : "arrow_downward"} size={18} />
						{t(dir === "asc" ? "table.ascending" : "table.descending")}
					</button>
				))}
			</fieldset>
		</div>
	);
}
