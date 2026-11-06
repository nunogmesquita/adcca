import type React from "react";
import { useState } from "react";
import { useLongPress } from "@/hooks/useLongPress";
import { t } from "@/i18n";
import type { CardRole, ColumnDef } from "./DataTable";

export type GroupTone = "warning" | "danger" | "success" | "info" | "neutral";

export interface RowGroup {
	/** The value `of` returns for rows in this group. */
	key: string;
	label: string;
	tone?: GroupTone;
	/** Starts folded, for groups that need no action, such as completed orders. */
	collapsed?: boolean;
}

/** Splits a phone list into status groups, in the order given; groups with no rows are left out. */
export interface RowGrouping<K extends string, R> {
	of: (row: R) => string;
	groups: RowGroup[];
	/** The column the groups come from; its value is in the group header, so rows leave it out. */
	column?: K;
	/** A short total for a group's header, e.g. the sum of its amounts. */
	summary?: (rows: R[]) => string;
}

interface DataRowListProps<K extends string, R extends { id: string }> {
	/** Visible columns in order; their `card` role places them in the row. */
	columns: ColumnDef<K>[];
	rows: R[];
	renderCell: (row: R, key: K) => React.ReactNode;
	/** Opens a row; without it the rows are not interactive. */
	onRowClick?: (row: R) => void;
	selectable: boolean;
	/** Selection mode: rows show checkboxes and a tap selects instead of opening. */
	selecting?: boolean;
	selectedIds: Set<string>;
	onToggleSelect: (id: string) => void;
	/** Selects or clears several rows at once, e.g. a whole group. */
	onSelectMany?: (ids: string[], selected: boolean) => void;
	/** A long press on a row starts selection mode with that row selected. */
	onStartSelecting?: (id: string) => void;
	grouping?: RowGrouping<K, R>;
}

const DOT: Record<GroupTone, string> = {
	warning: "bg-status-warning-text",
	danger: "bg-status-danger-text",
	success: "bg-status-success-text",
	info: "bg-status-info-text",
	neutral: "bg-status-neutral-text",
};

/** Splits the visible columns into the slots of a row. */
function rowLayout<K extends string>(columns: ColumnDef<K>[], hidden?: K) {
	const shown = columns.filter((c) => c.card !== "hidden" && c.key !== hidden);
	const title = shown.find((c) => c.card === "title") ?? shown.find((c) => !c.card) ?? shown[0];
	const rest = shown.filter((c) => c !== title);
	const withRole = (role: CardRole | undefined) => rest.filter((c) => c.card === role);
	return {
		title,
		amount: withRole("amount")[0],
		badges: withRole("badge"),
		// The second line: who, then any unlabelled column with its label, then dates and the like.
		line: [...withRole("subtitle"), ...withRole(undefined), ...withRole("meta")],
	};
}

/**
 * The phone layout of DataTable: thin rows in a bordered list, two lines each, so a screen holds
 * many records. Optional status groups put what needs action first, with a count and total in
 * each header. A long press starts selecting; in selection mode a group header selects its rows.
 */
export function DataRowList<K extends string, R extends { id: string }>({
	columns,
	rows,
	renderCell,
	onRowClick,
	selectable,
	selecting = false,
	selectedIds,
	onToggleSelect,
	onSelectMany,
	onStartSelecting,
	grouping,
}: Readonly<DataRowListProps<K, R>>) {
	const layout = rowLayout(columns, grouping?.column);
	const [toggled, setToggled] = useState<Set<string>>(new Set());
	const showChecks = selectable && (selecting || selectedIds.size > 0);

	const renderRows = (list: R[]) => (
		<ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
			{list.map((row) => (
				<DataRow
					key={row.id}
					row={row}
					layout={layout}
					renderCell={renderCell}
					showCheck={showChecks}
					selected={selectedIds.has(row.id)}
					onOpen={onRowClick}
					onToggleSelect={onToggleSelect}
					onLongPress={selectable ? onStartSelecting : undefined}
				/>
			))}
		</ul>
	);

	if (!grouping) return renderRows(rows);

	const sections = grouping.groups
		.map((group) => ({ group, items: rows.filter((r) => grouping.of(r) === group.key) }))
		.filter((s) => s.items.length > 0);
	// Folding only helps when there is something else to look at.
	const foldable = sections.length > 1;

	return (
		<div className="space-y-4">
			{sections.map(({ group, items }) => {
				const startsFolded = foldable && group.collapsed === true;
				const folded = startsFolded !== toggled.has(group.key);
				const ids = items.map((r) => r.id);
				const allSelected = ids.every((id) => selectedIds.has(id));
				const contentId = `group-${group.key}`;
				return (
					<section key={group.key} aria-label={group.label}>
						<div className="flex items-center gap-2">
							{showChecks && onSelectMany && (
								<input
									type="checkbox"
									checked={allSelected}
									onChange={() => onSelectMany(ids, !allSelected)}
									aria-label={t("table.selectGroup", { group: group.label })}
									className="ml-4 h-5 w-5 shrink-0 cursor-pointer accent-primary"
								/>
							)}
							<button
								type="button"
								onClick={() =>
									setToggled((prev) => {
										const next = new Set(prev);
										if (next.has(group.key)) next.delete(group.key);
										else next.add(group.key);
										return next;
									})
								}
								aria-expanded={!folded}
								aria-controls={contentId}
								className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 px-1 text-left text-sm"
							>
								<span
									className={`h-2 w-2 shrink-0 rounded-full ${DOT[group.tone ?? "neutral"]}`}
									aria-hidden="true"
								/>
								<span className="font-semibold text-on-surface">{group.label}</span>
								<span className="text-text-light">{items.length}</span>
								{grouping.summary && (
									<span className="ml-auto tabular-nums text-text-light">
										{grouping.summary(items)}
									</span>
								)}
								<span
									className={`material-symbols-outlined text-[20px] text-text-light transition motion-reduce:transition-none ${
										grouping.summary ? "" : "ml-auto"
									} ${folded ? "-rotate-90" : ""}`}
									aria-hidden="true"
								>
									expand_more
								</span>
							</button>
						</div>
						<div id={contentId} hidden={folded} className="mt-1">
							{!folded && renderRows(items)}
						</div>
					</section>
				);
			})}
		</div>
	);
}

interface DataRowProps<K extends string, R extends { id: string }> {
	row: R;
	layout: ReturnType<typeof rowLayout<K>>;
	renderCell: (row: R, key: K) => React.ReactNode;
	showCheck: boolean;
	selected: boolean;
	onOpen?: (row: R) => void;
	onToggleSelect: (id: string) => void;
	onLongPress?: (id: string) => void;
}

function DataRow<K extends string, R extends { id: string }>({
	row,
	layout,
	renderCell,
	showCheck,
	selected,
	onOpen,
	onToggleSelect,
	onLongPress,
}: Readonly<DataRowProps<K, R>>) {
	const press = useLongPress(() => onLongPress?.(row.id));
	const interactive = showCheck || onOpen !== undefined;

	function activate() {
		if (press.consumeClick()) return;
		if (showCheck) onToggleSelect(row.id);
		else onOpen?.(row);
	}

	const { title, amount, badges, line } = layout;
	return (
		<li
			tabIndex={interactive ? 0 : undefined}
			{...(onLongPress ? press.handlers : {})}
			onClick={interactive ? activate : undefined}
			onKeyDown={interactive ? (e) => e.key === "Enter" && activate() : undefined}
			className={`flex select-none items-center gap-3 px-4 py-2.5 transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [-webkit-touch-callout:none] ${
				interactive ? "cursor-pointer active:bg-bg-light" : ""
			} ${selected ? "bg-primary/5 shadow-[inset_3px_0_0_var(--color-primary)]" : ""}`}
		>
			{showCheck && (
				<input
					type="checkbox"
					checked={selected}
					onChange={() => onToggleSelect(row.id)}
					onClick={(e) => e.stopPropagation()}
					onKeyDown={(e) => e.stopPropagation()}
					aria-label={t("table.selectRow")}
					className="h-5 w-5 shrink-0 cursor-pointer accent-primary"
				/>
			)}
			<div className="min-w-0 flex-1">
				<div className="flex items-baseline justify-between gap-3">
					{title && (
						<div className="min-w-0 truncate font-medium text-on-surface">
							{renderCell(row, title.key)}
						</div>
					)}
					{amount && (
						<div className="shrink-0 text-sm font-semibold tabular-nums text-on-surface">
							<span className="sr-only">{amount.label}: </span>
							{renderCell(row, amount.key)}
						</div>
					)}
				</div>
				{(line.length > 0 || badges.length > 0) && (
					<div className="mt-0.5 flex items-center justify-between gap-3">
						<div className="min-w-0 truncate text-xs text-text-light">
							{line.map((col, i) => (
								<span key={col.key}>
									{col.card ? (
										<span className="sr-only">{col.label}: </span>
									) : (
										<span className="text-text-muted">{col.label} </span>
									)}
									{renderCell(row, col.key)}
									{/* After the value, not before the next: when a cell wraps (chips), the next line
									    must not start with a stray dot. */}
									{i < line.length - 1 && <span aria-hidden="true"> · </span>}
								</span>
							))}
						</div>
						{badges.length > 0 && (
							<div className="flex shrink-0 gap-1">
								{badges.map((col) => (
									<span key={col.key}>
										<span className="sr-only">{col.label}: </span>
										{renderCell(row, col.key)}
									</span>
								))}
							</div>
						)}
					</div>
				)}
			</div>
		</li>
	);
}
