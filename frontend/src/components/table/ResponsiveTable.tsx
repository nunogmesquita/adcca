import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { DataRowList } from "./DataRowList";
import type { CardRole } from "./DataTable";
import { ROW_LINK_CONTENT, RowLink } from "./RowLink";

export interface ResponsiveColumn<R> {
	key: string;
	label: string;
	render: (row: R) => ReactNode;
	/** Where the value sits in the phone row; see DataTable's CardRole. */
	card?: CardRole;
	/** Right-aligns numbers and amounts in the table. */
	align?: "start" | "end";
}

interface ResponsiveTableProps<R> {
	columns: ResponsiveColumn<R>[];
	rows: R[];
	rowKey: (row: R) => string;
	/** The page a row opens; rows become real links (new tab with Ctrl/⌘, middle or right click). */
	rowHref?: (row: R) => string;
	/** Extra classes for a table row, e.g. dimming a suspended athlete. */
	rowClassName?: (row: R) => string;
}

/**
 * A small read-only table for detail pages and dashboards. On phones each row becomes a thin
 * two-line row (the same as list pages), so columns are never squeezed into hyphenated slivers; on wider
 * screens it is a plain table that scrolls sideways if it must.
 */
export function ResponsiveTable<R>({
	columns,
	rows,
	rowKey,
	rowHref,
	rowClassName,
}: Readonly<ResponsiveTableProps<R>>) {
	const isPhone = useIsPhone();
	const navigate = useNavigate();
	const openRow = rowHref && ((row: R) => navigate(rowHref(row)));

	if (isPhone) {
		const keyed = rows.map((row) => ({ id: rowKey(row), row }));
		const byKey = new Map(columns.map((c) => [c.key, c]));
		return (
			<DataRowList
				columns={columns.map(({ key, label, card }) => ({ key, label, card }))}
				rows={keyed}
				renderCell={(item, key) => byKey.get(key)?.render(item.row)}
				onRowClick={openRow && ((item) => openRow(item.row))}
				selectable={false}
				selectedIds={new Set()}
				onToggleSelect={() => {}}
			/>
		);
	}

	const alignClass = (col: ResponsiveColumn<R>) =>
		col.align === "end" ? "text-right" : "text-left";

	return (
		<div className="overflow-x-auto">
			<table className="w-full text-sm [hyphens:manual]">
				<thead>
					<tr className="border-b border-border text-xs uppercase tracking-wide text-text-light">
						{columns.map((col) => (
							<th
								key={col.key}
								className={`whitespace-nowrap pb-2 pr-4 font-medium last:pr-0 ${alignClass(col)}`}
							>
								{col.label}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr
							key={rowKey(row)}
							onKeyDown={openRow && ((e) => e.key === "Enter" && openRow(row))}
							tabIndex={openRow ? 0 : undefined}
							className={`border-b border-border/50 ${
								openRow ? "cursor-pointer hover:bg-bg-light" : ""
							} ${rowClassName?.(row) ?? ""}`}
						>
							{columns.map((col) => (
								<td key={col.key} className={`relative py-2 pr-4 last:pr-0 ${alignClass(col)}`}>
									{rowHref ? (
										<>
											<RowLink to={rowHref(row)} />
											<div className={ROW_LINK_CONTENT}>{col.render(row)}</div>
										</>
									) : (
										col.render(row)
									)}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
