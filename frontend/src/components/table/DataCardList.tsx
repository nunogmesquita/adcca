import type React from "react";
import { t } from "@/i18n";
import type { CardRole, ColumnDef } from "./DataTable";

interface DataCardListProps<K extends string, R extends { id: string }> {
	/** Visible columns in order; their `card` role places them on the card. */
	columns: ColumnDef<K>[];
	rows: R[];
	renderCell: (row: R, key: K) => React.ReactNode;
	onRowClick: (row: R) => void;
	selectable: boolean;
	selectedIds: Set<string>;
	onToggleSelect: (id: string) => void;
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/** Splits the visible columns into the slots of a card. */
function cardLayout<K extends string>(columns: ColumnDef<K>[]) {
	const title =
		columns.find((c) => c.card === "title") ?? columns.find((c) => !c.card) ?? columns[0];
	const rest = columns.filter((c) => c !== title && c.card !== "hidden");
	const withRole = (role: CardRole | undefined) => rest.filter((c) => c.card === role);
	return {
		title,
		badges: withRole("badge"),
		subtitle: withRole("subtitle")[0],
		amount: withRole("amount")[0],
		meta: withRole("meta"),
		details: withRole(undefined),
	};
}

/**
 * The phone layout of DataTable: one card per row. The heading, a status badge, the person and
 * the amount come first, so a card reads at a glance; any other column follows as a labelled
 * value. Sorting, select all and deleting live in DataTable's results and selection bars.
 */
export function DataCardList<K extends string, R extends { id: string }>({
	columns,
	rows,
	renderCell,
	onRowClick,
	selectable,
	selectedIds,
	onToggleSelect,
}: Readonly<DataCardListProps<K, R>>) {
	const { title, badges, subtitle, amount, meta, details } = cardLayout(columns);

	return (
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
						className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition focus-visible:outline-2 focus-visible:outline-primary active:bg-bg-light ${
							selected
								? "border-primary bg-primary/5 shadow-[inset_4px_0_0_var(--color-primary)]"
								: "border-border bg-surface"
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
							<div className="flex items-start justify-between gap-2">
								{title && (
									<div className="line-clamp-2 min-w-0 font-semibold leading-snug text-on-surface">
										{renderCell(row, title.key)}
									</div>
								)}
								{badges.length > 0 && (
									<div className="flex shrink-0 flex-wrap justify-end gap-1">
										{badges.map((col) => (
											<span key={col.key}>
												<span className="sr-only">{col.label}: </span>
												{renderCell(row, col.key)}
											</span>
										))}
									</div>
								)}
							</div>
							{(subtitle || amount) && (
								<div className="mt-1 flex items-baseline justify-between gap-3">
									<div className="min-w-0 truncate text-sm text-text-light">
										{subtitle && (
											<>
												<span className="sr-only">{subtitle.label}: </span>
												{renderCell(row, subtitle.key)}
											</>
										)}
									</div>
									{amount && (
										<div className="shrink-0 text-sm font-semibold tabular-nums text-on-surface">
											<span className="sr-only">{amount.label}: </span>
											{renderCell(row, amount.key)}
										</div>
									)}
								</div>
							)}
							{details.length > 0 && (
								<dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
									{details.map((col) => (
										<div key={col.key} className="min-w-0">
											<dt className="truncate text-xs text-text-light">{col.label}</dt>
											<dd className="line-clamp-2 break-words text-sm text-on-surface">
												{renderCell(row, col.key)}
											</dd>
										</div>
									))}
								</dl>
							)}
							{meta.length > 0 && (
								<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-light">
									{meta.map((col) => (
										<span key={col.key}>
											<span className="sr-only">{col.label}: </span>
											{renderCell(row, col.key)}
										</span>
									))}
								</div>
							)}
						</div>
					</li>
				);
			})}
		</ul>
	);
}
