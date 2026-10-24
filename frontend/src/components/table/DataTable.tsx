import type React from "react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { BulkDeleteDialog, type BulkRemoveKind } from "./BulkDeleteDialog";
import { DataCardList } from "./DataCardList";
import { type ExportColumn, ExportDialog, printTable } from "./ExportDialog";
import { TablePaginationFooter, useTablePagination } from "./TablePagination";

export interface ColumnDef<K extends string> {
	key: K;
	label: string;
	toggleable?: boolean; // false = always visible (pinned)
	defaultVisible?: boolean;
}

interface DataTableProps<K extends string, R extends { id: string }> {
	columns: ColumnDef<K>[];
	rows: R[];
	renderCell: (row: R, key: K) => React.ReactNode;
	sortField: K;
	sortDir: "asc" | "desc";
	onSort: (key: K) => void;
	onRowClick: (row: R) => void;
	exportTitle: string;
	exportColumns: ExportColumn[];
	exportData: Record<string, string>[];
	entityLabel: string;
	onBulkDelete?: (ids: Set<string>) => void | Promise<void>;
	/** Whether [onBulkDelete] deletes or archives the rows; only changes the wording. */
	bulkRemoveKind?: BulkRemoveKind;
	renderBulkActions?: (selectedIds: Set<string>, clearSelection: () => void) => React.ReactNode;
	readOnly?: boolean;
}

/**
 * Sortable, selectable list with column picking, print and export.
 *
 * - Phones: stacked cards (see DataCardList), sorted from a select.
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
	exportTitle,
	exportColumns,
	exportData,
	entityLabel,
	onBulkDelete,
	bulkRemoveKind = "delete",
	renderBulkActions,
	readOnly = false,
}: Readonly<DataTableProps<K, R>>) {
	const selectable = !readOnly && (onBulkDelete !== undefined || renderBulkActions !== undefined);
	const deletable = !readOnly && onBulkDelete !== undefined;
	const isPhone = useIsPhone();
	const toggleableColumns = columns.filter((c) => c.toggleable !== false);
	const pinnedColumns = columns.filter((c) => c.toggleable === false);

	const [visibleCols, setVisibleCols] = useState<Set<K>>(
		new Set(toggleableColumns.filter((c) => c.defaultVisible !== false).map((c) => c.key)),
	);
	const [showColFilter, setShowColFilter] = useState(false);
	const [colWidths, setColWidths] = useState<Record<string, number>>({});
	const resizingRef = useRef<{
		key: string;
		startX: number;
		startWidth: number;
		minWidth: number;
	} | null>(null);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [showBulkDelete, setShowBulkDelete] = useState(false);
	const [hoveredId, setHoveredId] = useState<string | null>(null);
	const [showExport, setShowExport] = useState(false);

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
		setSelectedIds(new Set());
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
		const visibleExportCols = exportColumns.filter(
			(c) => visibleCols.has(c.key as K) || pinnedColumns.some((p) => p.key === c.key),
		);
		printTable(exportTitle, visibleExportCols, activeExportData);
	}

	const defaultExportCols = [
		...pinnedColumns.map((c) => c.key),
		...toggleableColumns.filter((c) => c.defaultVisible !== false).map((c) => c.key),
	];

	return (
		<div>
			{/* Toolbar */}
			<div className="relative mb-3 flex items-center gap-2">
				<button
					type="button"
					onClick={() => setShowColFilter(!showColFilter)}
					aria-expanded={showColFilter}
					className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text transition hover:border-primary/50"
				>
					<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
						view_column
					</span>
					{t("table.columns")}
				</button>
				<div className="ml-auto flex items-center gap-2">
					<Button
						variant="outline"
						size="sm"
						onClick={() => {
							setShowColFilter(false);
							handlePrint();
						}}
					>
						{t("table.print")}
						{selectedIds.size > 0 && ` (${selectedIds.size})`}
					</Button>
					<Button
						variant="outline"
						size="sm"
						onClick={() => {
							setShowColFilter(false);
							setShowExport(true);
						}}
					>
						{t("table.export")}
						{selectedIds.size > 0 && ` (${selectedIds.size})`}
					</Button>
				</div>
				{showColFilter && (
					<>
						<button
							type="button"
							className="fixed inset-0 z-0 cursor-default"
							onClick={() => setShowColFilter(false)}
							aria-label={t("table.closeMenu")}
							tabIndex={-1}
						/>
						<div className="absolute left-0 top-full z-10 mt-1 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface p-2 shadow-lg">
							<div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
								{toggleableColumns.map((col) => (
									<button
										key={col.key}
										type="button"
										onClick={() => toggleColumn(col.key)}
										className={`flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-justify text-xs transition ${
											visibleCols.has(col.key)
												? "bg-primary/10 font-medium text-primary"
												: "text-text-light hover:bg-bg-light"
										}`}
									>
										<span className="w-3.5 text-center">{visibleCols.has(col.key) ? "✓" : ""}</span>
										{col.label}
									</button>
								))}
							</div>
						</div>
					</>
				)}
			</div>

			{rows.length === 0 ? (
				<p className="mt-4 text-sm text-text-light">{t("table.noResults")}</p>
			) : (
				<>
					{selectable && selectedIds.size > 0 && (
						<div className="mb-2 flex flex-wrap items-center gap-2">
							<span className="text-xs text-text-light">
								{t("table.selectedCount", { count: String(selectedIds.size) })}
							</span>
							{renderBulkActions?.(selectedIds, () => setSelectedIds(new Set()))}
							{onBulkDelete && (
								<Button variant="danger" size="sm" onClick={() => setShowBulkDelete(true)}>
									<span className="material-symbols-outlined text-[16px]" aria-hidden="true">
										{bulkRemoveKind === "archive" ? "archive" : "delete"}
									</span>
									{t(
										bulkRemoveKind === "archive" ? "table.archiveSelected" : "table.deleteSelected",
									)}
								</Button>
							)}
						</div>
					)}
					{isPhone ? (
						<DataCardList
							columns={visibleColumns}
							rows={rows.slice(0, visibleCount)}
							renderCell={renderCell}
							sortField={sortField}
							sortDir={sortDir}
							onSort={onSort}
							onRowClick={onRowClick}
							selectable={selectable}
							selectedIds={selectedIds}
							onToggleSelect={toggleSelect}
							onToggleSelectAll={toggleSelectAll}
							onDeleteRow={
								deletable
									? (id) => {
											setSelectedIds(new Set([id]));
											setShowBulkDelete(true);
										}
									: undefined
							}
						/>
					) : (
						<div className="overflow-x-auto rounded-xl border border-border bg-surface">
							<table className="w-full min-w-max text-justify text-sm lg:min-w-0 lg:table-fixed">
								<thead className="border-b border-border bg-bg-light">
									<tr>
										{selectable && (
											<th className="w-10 px-3 py-3">
												<input
													type="checkbox"
													checked={
														rows.slice(0, visibleCount).length > 0 &&
														rows.slice(0, visibleCount).every((r) => selectedIds.has(r.id))
													}
													onChange={toggleSelectAll}
													className="cursor-pointer"
												/>
											</th>
										)}
										{visibleColumns.map((col) => (
											<th
												key={col.key}
												style={
													colWidths[col.key]
														? { width: colWidths[col.key], minWidth: colWidths[col.key] }
														: undefined
												}
												className="relative select-none px-4 py-3 font-medium text-text-light"
											>
												<button
													type="button"
													className="cursor-pointer hover:text-on-surface"
													onClick={() => onSort(col.key)}
												>
													{col.label}
													{sortField === col.key && (
														<span className="ml-1">{sortDir === "asc" ? "↑" : "↓"}</span>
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
											className={`cursor-pointer hover:bg-bg-light ${selectedIds.has(row.id) ? "bg-status-danger-bg" : ""}`}
											onClick={() => onRowClick(row)}
											onKeyDown={(e) => e.key === "Enter" && onRowClick(row)}
											onMouseEnter={() => setHoveredId(row.id)}
											onMouseLeave={() => setHoveredId(null)}
											tabIndex={0}
										>
											{selectable && (
												<td
													className="px-3 py-3"
													onClick={(e) => e.stopPropagation()}
													onKeyDown={(e) => {
														if (e.key === "Enter") e.stopPropagation();
													}}
												>
													<input
														type="checkbox"
														checked={selectedIds.has(row.id)}
														onChange={() => toggleSelect(row.id)}
														className="cursor-pointer"
													/>
												</td>
											)}
											{visibleColumns.map((col) => (
												<td
													key={col.key}
													className="max-w-80 truncate px-4 py-3 text-on-surface lg:max-w-none"
												>
													{renderCell(row, col.key)}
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
														<span
															className="material-symbols-outlined text-[20px]"
															aria-hidden="true"
														>
															delete
														</span>
													</button>
												</td>
											)}
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</>
			)}

			<TablePaginationFooter
				visibleCount={visibleCount}
				total={rows.length}
				pageSize={pageSize}
				onLoadMore={loadMore}
				onPageSizeChange={onPageSizeChange}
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
					onClose={() => setShowExport(false)}
				/>
			)}
		</div>
	);
}
