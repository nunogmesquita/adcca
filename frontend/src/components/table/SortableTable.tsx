import { type ReactNode, useMemo, useState } from "react";
import { ICONS, Icon } from "@/components/ui/Icon";

export interface SortableColumn<R> {
	readonly key: string;
	readonly label: string;
	/** What the column sorts by; null goes last whichever way it is sorted. */
	readonly value: (row: R) => number | string | null;
	/** What the cell shows; the value when left out. */
	readonly render?: (row: R) => ReactNode;
}

interface SortableTableProps<R> {
	/** What the table lists, for screen readers. */
	readonly label: string;
	/** The first names each row; the others are numbers or short answers, centred. */
	readonly columns: readonly SortableColumn<R>[];
	readonly rows: readonly R[];
	readonly rowKey: (row: R) => string;
	/** The column it opens sorted by, best first. */
	readonly sortBy: string;
}

type Direction = "asc" | "desc";

/** Names read A to Z first; numbers, the highest first. */
const firstDirection = (value: number | string | null): Direction =>
	typeof value === "string" ? "asc" : "desc";

function compare(a: number | string | null, b: number | string | null, direction: Direction) {
	if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
	const order =
		typeof a === "string" || typeof b === "string"
			? String(a).localeCompare(String(b), "pt")
			: a - b;
	return direction === "asc" ? order : -order;
}

/** A small table every column of which sorts: a click for the highest first, another to turn it round. */
export function SortableTable<R>({ label, columns, rows, rowKey, sortBy }: SortableTableProps<R>) {
	const [sort, setSort] = useState<{ key: string; direction: Direction }>({
		key: sortBy,
		direction: "desc",
	});
	const sorted = useMemo(() => {
		const column = columns.find((c) => c.key === sort.key);
		if (!column) return rows;
		return [...rows].sort((a, b) => compare(column.value(a), column.value(b), sort.direction));
	}, [rows, columns, sort]);

	const sortOn = (column: SortableColumn<R>) =>
		setSort((now) => {
			if (now.key === column.key) {
				return { ...now, direction: now.direction === "asc" ? "desc" : "asc" };
			}
			const sample = rows.map(column.value).find((value) => value !== null) ?? null;
			return { key: column.key, direction: firstDirection(sample) };
		});

	return (
		<div className="overflow-x-auto rounded-lg border border-border bg-surface">
			<table aria-label={label} className="w-full text-start text-sm">
				<thead className="bg-surface-container text-text-light">
					<tr>
						{columns.map((column, index) => {
							const active = sort.key === column.key;
							return (
								<th
									key={column.key}
									scope="col"
									aria-sort={
										active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined
									}
									className={index === 0 ? "sticky left-0 z-10 bg-surface-container" : ""}
								>
									<button
										type="button"
										onClick={() => sortOn(column)}
										className={`flex min-h-11 w-full cursor-pointer items-center gap-1 px-2 text-xs transition hover:text-on-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
											index === 0 ? "justify-start pl-3 text-start" : "justify-center"
										} ${active ? "font-bold text-navy-ink" : "font-medium"}`}
									>
										{column.label}
										{active && (
											<Icon
												name={sort.direction === "asc" ? ICONS.sortAscending : ICONS.sortDescending}
												size={16}
											/>
										)}
									</button>
								</th>
							);
						})}
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{sorted.map((row) => {
						const [name, ...rest] = columns;
						return (
							<tr key={rowKey(row)}>
								{name && (
									<th
										scope="row"
										className="sticky left-0 z-10 bg-surface px-3 py-2 text-start font-medium text-on-surface"
									>
										{(name.render ?? name.value)(row)}
									</th>
								)}
								{rest.map((column) => (
									<td key={column.key} className="px-2 py-2 text-center tabular-nums">
										{(column.render ?? column.value)(row)}
									</td>
								))}
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}
