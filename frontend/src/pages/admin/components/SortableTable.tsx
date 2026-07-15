import { useMemo, useRef, useState } from "react";
import type { AdminActivity } from "../../../api/admin";

type SortField = "code" | "sport" | "level" | "coach" | "price" | "programKey" | "location" | "schedule";
type SortDir = "asc" | "desc";

const ALL_COLUMNS: { key: SortField; label: string }[] = [
	{ key: "code", label: "Código" },
	{ key: "sport", label: "Modalidade" },
	{ key: "level", label: "Escalão" },
	{ key: "schedule", label: "Horário" },
	{ key: "coach", label: "Treinador" },
	{ key: "price", label: "Preço" },
	{ key: "programKey", label: "Programa" },
	{ key: "location", label: "Local" },
];

interface SortableTableProps {
	activities: AdminActivity[];
	onEdit: (a: AdminActivity) => void;
	onDelete: (a: AdminActivity) => void;
}

export function SortableTable({ activities, onEdit, onDelete }: SortableTableProps) {
	const [visibleCols, setVisibleCols] = useState<Set<SortField>>(
		new Set(ALL_COLUMNS.map((c) => c.key)),
	);
	const [sortField, setSortField] = useState<SortField>("code");
	const [sortDir, setSortDir] = useState<SortDir>("asc");
	const [showColFilter, setShowColFilter] = useState(false);
	const [colWidths, setColWidths] = useState<Record<string, number>>({});
	const resizingRef = useRef<{ key: string; startX: number; startWidth: number } | null>(null);

	function onResizeStart(e: React.MouseEvent, key: string, thEl: HTMLElement) {
		e.preventDefault();
		e.stopPropagation();
		resizingRef.current = { key, startX: e.clientX, startWidth: thEl.offsetWidth };
		function onMouseMove(ev: MouseEvent) {
			const resizing = resizingRef.current;
			if (!resizing) return;
			const newWidth = Math.max(60, resizing.startWidth + ev.clientX - resizing.startX);
			setColWidths((prev) => ({ ...prev, [resizing.key]: newWidth }));
		}
		function onMouseUp() {
			resizingRef.current = null;
			document.removeEventListener("mousemove", onMouseMove);
			document.removeEventListener("mouseup", onMouseUp);
		}
		document.addEventListener("mousemove", onMouseMove);
		document.addEventListener("mouseup", onMouseUp);
	}

	function handleSort(field: SortField) {
		if (sortField === field) {
			setSortDir(sortDir === "asc" ? "desc" : "asc");
		} else {
			setSortField(field);
			setSortDir("asc");
		}
	}

	function toggleColumn(key: SortField) {
		const next = new Set(visibleCols);
		if (next.has(key)) {
			if (next.size > 1) next.delete(key);
		} else {
			next.add(key);
		}
		setVisibleCols(next);
	}

	const sorted = useMemo(() => {
		return [...activities].sort((a, b) => {
			const aVal = getCellValue(a, sortField);
			const bVal = getCellValue(b, sortField);
			const cmp = aVal.localeCompare(bVal, "pt", { numeric: true });
			return sortDir === "asc" ? cmp : -cmp;
		});
	}, [activities, sortField, sortDir]);

	const columns = ALL_COLUMNS.filter((c) => visibleCols.has(c.key));

	return (
		<div>
			{/* Column visibility toggle */}
			<div className="relative mb-3">
				<button
					type="button"
					onClick={() => setShowColFilter(!showColFilter)}
					className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text shadow-sm transition hover:border-primary/50 hover:bg-bg-light"
				>
					<span>⚙️</span>
				</button>
				{showColFilter && (
					<div className="absolute left-0 top-full z-10 mt-1 rounded-lg border border-border bg-white p-2 shadow-lg">
						<div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
							{ALL_COLUMNS.map((col) => (
								<button
									key={col.key}
									type="button"
									onClick={() => toggleColumn(col.key)}
									className={`flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition ${
										visibleCols.has(col.key)
											? "bg-primary/10 font-medium text-primary"
											: "text-text-light hover:bg-bg-light"
									}`}
								>
									<span className="w-3.5 text-center">
										{visibleCols.has(col.key) ? "✓" : ""}
									</span>
									{col.label}
								</button>
							))}
						</div>
					</div>
				)}
			</div>

			<div className="overflow-x-auto rounded-xl border border-border bg-white">
				<table className="w-full table-fixed text-left text-sm">
					<thead className="border-b border-border bg-bg-light">
						<tr>
							{columns.map((col) => (
								<th
									key={col.key}
									style={colWidths[col.key] ? { width: colWidths[col.key], minWidth: colWidths[col.key] } : undefined}
									className="relative select-none px-4 py-3 font-medium text-text-light"
								>
									<span className="cursor-pointer hover:text-gray-800" onClick={() => handleSort(col.key)}>
										{col.label}
										{sortField === col.key && (
											<span className="ml-1">{sortDir === "asc" ? "↑" : "↓"}</span>
										)}
									</span>
									<span
										className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/40"
										onMouseDown={(e) => onResizeStart(e, col.key, e.currentTarget.closest("th") as HTMLElement)}
									/>
								</th>
							))}
							<th className="relative select-none px-4 py-3 font-medium text-text-light">Ações</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{sorted.map((a) => (
							<tr key={a.id} className="hover:bg-bg-light">
								{columns.map((col) => (
									<td key={col.key} className="px-4 py-3">
										{renderCell(a, col.key)}
									</td>
								))}
								<td className="px-4 py-3">
									<div className="flex gap-2">
										<button
											type="button"
											onClick={() => onEdit(a)}
											className="text-xs font-medium text-green-800 hover:underline cursor-pointer"
										>
											Editar
										</button>
										<button
											type="button"
											onClick={() => onDelete(a)}
											className="text-xs font-medium text-primary hover:underline cursor-pointer"
										>
											Eliminar
										</button>
									</div>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}

function getCellValue(a: AdminActivity, field: SortField): string {
	switch (field) {
		case "code":
			return a.code;
		case "sport":
			return a.sport;
		case "level":
			return a.level;
		case "coach":
			return a.coach ?? "";
		case "price":
			return String(a.price);
		case "programKey":
			return a.programKey;
		case "location":
			return a.location;
		case "schedule":
			return a.schedule.map((s) => `${s.weekday} ${s.startTime}`).join(", ");
	}
}

function renderCell(a: AdminActivity, field: SortField) {
	switch (field) {
		case "code":
			return (
				<span className="rounded bg-secondary/10 px-1.5 py-0.5 text-xs font-bold text-secondary">
					{a.code}
				</span>
			);
		case "sport":
			return <span className="font-medium text-gray-800">{a.sport}</span>;
		case "level":
			return a.level;
		case "coach":
			return <span className="text-text-light">{a.coach ?? "A definir"}</span>;
		case "price":
			return `${a.price} EUR`;
		case "programKey":
			return (
				<span
					className={`rounded px-1.5 py-0.5 text-xs font-medium ${a.programKey === "HOOPI" ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary"}`}
				>
					{a.programKey}
				</span>
			);
		case "location":
			return <span className="text-text-light">{a.location}</span>;
		case "schedule":
			return (
				<div className="space-y-0.5">
					{a.schedule.map((s) => (
						<div key={`${s.weekdayKey}-${s.startTime}`} className="text-xs text-text-light">
							<span className="font-medium text-gray-800">{s.weekday}</span> {s.startTime}-{s.endTime}
						</div>
					))}
				</div>
			);
	}
}
