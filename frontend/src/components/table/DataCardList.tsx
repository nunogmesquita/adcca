import type React from "react";
import { t } from "@/i18n";
import type { ColumnDef } from "./DataTable";

interface DataCardListProps<K extends string, R extends { id: string }> {
	/** Visible columns in order; the first one titles each card. */
	columns: ColumnDef<K>[];
	rows: R[];
	renderCell: (row: R, key: K) => React.ReactNode;
	sortField: K;
	sortDir: "asc" | "desc";
	onSort: (key: K) => void;
	onRowClick: (row: R) => void;
	selectable: boolean;
	selectedIds: Set<string>;
	onToggleSelect: (id: string) => void;
	onToggleSelectAll: () => void;
	/** Shown on each card when rows can be deleted one by one. */
	onDeleteRow?: (id: string) => void;
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/**
 * The phone layout of DataTable: one card per row, the first column as its title and the other
 * columns as labelled values, so nothing is squeezed into unreadable slivers. Sorting moves from
 * the column headers into a select above the list.
 */
export function DataCardList<K extends string, R extends { id: string }>({
	columns,
	rows,
	renderCell,
	sortField,
	sortDir,
	onSort,
	onRowClick,
	selectable,
	selectedIds,
	onToggleSelect,
	onToggleSelectAll,
	onDeleteRow,
}: Readonly<DataCardListProps<K, R>>) {
	const [titleColumn, ...detailColumns] = columns;
	const allSelected = rows.length > 0 && rows.every((r) => selectedIds.has(r.id));

	return (
		<div>
			<div className="mb-3 flex items-center gap-2">
				{selectable && (
					<label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 pr-2 text-xs text-text-light">
						<input
							type="checkbox"
							checked={allSelected}
							onChange={onToggleSelectAll}
							className="h-4 w-4 cursor-pointer accent-primary"
						/>
						{t("table.selectAll")}
					</label>
				)}
				<label className="ml-auto flex min-w-0 items-center gap-2 text-xs text-text-light">
					<span className="shrink-0">{t("table.sortBy")}</span>
					<select
						value={sortField}
						onChange={(e) => onSort(e.target.value as K)}
						className="min-h-11 min-w-0 rounded-lg border border-border bg-surface px-2 text-sm text-on-surface"
					>
						{columns.map((col) => (
							<option key={col.key} value={col.key}>
								{col.label}
							</option>
						))}
					</select>
				</label>
				<button
					type="button"
					onClick={() => onSort(sortField)}
					aria-label={sortDir === "asc" ? t("table.sortAscending") : t("table.sortDescending")}
					className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-on-surface"
				>
					<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
						{sortDir === "asc" ? "arrow_upward" : "arrow_downward"}
					</span>
				</button>
			</div>

			<ul className="space-y-2">
				{rows.map((row) => {
					const selected = selectedIds.has(row.id);
					return (
						<li
							key={row.id}
							// biome-ignore lint/a11y/noNoninteractiveTabindex: same keyboard access as a table row
							tabIndex={0}
							onClick={() => onRowClick(row)}
							onKeyDown={(e) => e.key === "Enter" && onRowClick(row)}
							className={`flex cursor-pointer gap-3 rounded-xl border bg-surface p-4 transition focus-visible:outline-2 focus-visible:outline-primary active:bg-bg-light ${
								selected ? "border-primary/60 bg-status-danger-bg" : "border-border"
							}`}
						>
							{selectable && (
								// biome-ignore lint/a11y/noStaticElementInteractions: keeps a checkbox tap from opening the row
								// biome-ignore lint/a11y/useKeyWithClickEvents: the checkbox inside handles the keyboard
								<div onClick={stop} className="-m-2 flex items-start p-2">
									<input
										type="checkbox"
										checked={selected}
										onChange={() => onToggleSelect(row.id)}
										onKeyDown={stop}
										aria-label={t("table.selectRow")}
										className="mt-0.5 h-5 w-5 cursor-pointer accent-primary"
									/>
								</div>
							)}
							<div className="min-w-0 flex-1">
								{titleColumn && (
									<div className="truncate font-semibold text-on-surface">
										{renderCell(row, titleColumn.key)}
									</div>
								)}
								{detailColumns.length > 0 && (
									<dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
										{detailColumns.map((col) => (
											<div key={col.key} className="min-w-0">
												<dt className="truncate text-xs text-text-light">{col.label}</dt>
												<dd className="truncate text-sm text-on-surface">
													{renderCell(row, col.key)}
												</dd>
											</div>
										))}
									</dl>
								)}
							</div>
							{onDeleteRow && (
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										onDeleteRow(row.id);
									}}
									onKeyDown={stop}
									aria-label={t("table.deleteTitle")}
									className="-m-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-light hover:bg-status-danger-bg hover:text-status-danger-text"
								>
									<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
										delete
									</span>
								</button>
							)}
						</li>
					);
				})}
			</ul>
		</div>
	);
}
