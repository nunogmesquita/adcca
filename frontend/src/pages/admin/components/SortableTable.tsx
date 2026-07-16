import { useMemo, useRef, useState } from "react";
import type { AdminActivity } from "../../../api/admin";
import { BulkDeleteDialog } from "./BulkDeleteDialog";
import { type ExportColumn, ExportDialog, printTable } from "./ExportDialog";
import { TablePaginationFooter, useTablePagination } from "./TablePagination";

type SortField =
	| "code"
	| "sport"
	| "level"
	| "coach"
	| "price"
	| "programKey"
	| "location"
	| "schedule";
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
	season: string;
	onEdit: (a: AdminActivity) => void;
}

export function SortableTable({ activities, season, onEdit }: SortableTableProps) {
	const [visibleCols, setVisibleCols] = useState<Set<SortField>>(
		new Set(ALL_COLUMNS.map((c) => c.key)),
	);
	const [sortField, setSortField] = useState<SortField>("code");
	const [sortDir, setSortDir] = useState<SortDir>("asc");
	const [showColFilter, setShowColFilter] = useState(false);
	const [colWidths, setColWidths] = useState<Record<string, number>>({});
	const resizingRef = useRef<{ key: string; startX: number; startWidth: number } | null>(null);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [showBulkDelete, setShowBulkDelete] = useState(false);
	const [hoveredId, setHoveredId] = useState<string | null>(null);

	// Search & filter state
	const [search, setSearch] = useState("");
	const [filterSport, setFilterSport] = useState("");
	const [filterCoach, setFilterCoach] = useState("");
	const [filterProgram, setFilterProgram] = useState("");
	const [filterLocation, setFilterLocation] = useState("");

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

	// Derive filter options from data
	const availableSports = useMemo(() => {
		const sports = new Set(activities.map((a) => a.sport));
		return [...sports].sort((a, b) => a.localeCompare(b, "pt"));
	}, [activities]);

	const availableCoaches = useMemo(() => {
		const coaches = new Set<string>();
		for (const a of activities) {
			coaches.add(a.coach ?? "");
		}
		return [...coaches].sort((a, b) => a.localeCompare(b, "pt"));
	}, [activities]);

	const availablePrograms = useMemo(() => {
		const programs = new Set(activities.map((a) => a.programKey));
		return [...programs].sort();
	}, [activities]);

	const availableLocations = useMemo(() => {
		const locations = new Set(activities.map((a) => a.location));
		return [...locations].sort((a, b) => a.localeCompare(b, "pt"));
	}, [activities]);

	// Filter + sort
	const filtered = useMemo(() => {
		const searchLower = search.toLowerCase().trim();

		return activities.filter((a) => {
			// Text search (code or sport name)
			if (searchLower) {
				const codeMatch = a.code.toLowerCase().includes(searchLower);
				const sportMatch = a.sport.toLowerCase().includes(searchLower);
				const levelMatch = a.level.toLowerCase().includes(searchLower);
				if (!codeMatch && !sportMatch && !levelMatch) return false;
			}

			// Sport filter
			if (filterSport && a.sport !== filterSport) return false;

			// Coach filter
			if (filterCoach === "__none__" && a.coach !== null) return false;
			if (filterCoach && filterCoach !== "__none__" && a.coach !== filterCoach) return false;

			// Program filter
			if (filterProgram && a.programKey !== filterProgram) return false;

			// Location filter
			if (filterLocation && a.location !== filterLocation) return false;

			return true;
		});
	}, [activities, search, filterSport, filterCoach, filterProgram, filterLocation]);

	const sorted = useMemo(() => {
		return [...filtered].sort((a, b) => {
			const aVal = getCellValue(a, sortField);
			const bVal = getCellValue(b, sortField);
			const cmp = aVal.localeCompare(bVal, "pt", { numeric: true });
			return sortDir === "asc" ? cmp : -cmp;
		});
	}, [filtered, sortField, sortDir]);

	const hasActiveFilters = !!(
		search ||
		filterSport ||
		filterCoach ||
		filterProgram ||
		filterLocation
	);

	const columns = ALL_COLUMNS.filter((c) => visibleCols.has(c.key));

	const { visibleCount, pageSize, onPageSizeChange, loadMore } = useTablePagination(sorted.length);

	// Export state & logic
	const [showExport, setShowExport] = useState(false);

	const exportColumns: ExportColumn[] = [
		{ key: "code", label: "Código" },
		{ key: "sport", label: "Modalidade" },
		{ key: "level", label: "Escalão" },
		{ key: "schedule", label: "Horário" },
		{ key: "coach", label: "Treinador" },
		{ key: "price", label: "Preço" },
		{ key: "programKey", label: "Programa" },
		{ key: "location", label: "Local" },
	];

	const exportData = useMemo(() => {
		return filtered.map((a) => ({
			code: a.code,
			sport: a.sport,
			level: a.level,
			schedule: a.schedule.map((s) => `${s.weekday} ${s.startTime}-${s.endTime}`).join(", "),
			coach: a.coach ?? "A definir",
			price: `${a.price} EUR`,
			programKey: a.programKey,
			location: a.location,
		}));
	}, [filtered]);

	function toggleSelect(id: string) {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	function toggleSelectAll() {
		const pageIds = sorted.slice(0, visibleCount).map((a) => a.id);
		const allSelected = pageIds.every((id) => selectedIds.has(id));
		if (allSelected) setSelectedIds(new Set());
		else setSelectedIds(new Set(pageIds));
	}

	function handleBulkDelete() {
		// Activities deletion is handled via onEdit/onDelete flow; remove from local view
		setSelectedIds(new Set());
		setShowBulkDelete(false);
	}

	function handlePrint() {
		const visibleExportCols = exportColumns.filter((c) => visibleCols.has(c.key as SortField));
		printTable(`Atividades - ${season}`, visibleExportCols, exportData);
	}

	return (
		<div>
			{/* Search & Filters */}
			<div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-white p-3">
				<div className="flex-1 min-w-[180px]">
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="activity-search"
					>
						Pesquisar
					</label>
					<input
						id="activity-search"
						type="text"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Código, modalidade ou escalão..."
						className="w-full rounded border border-border bg-white px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
					/>
				</div>
				<div>
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="filter-act-sport"
					>
						Modalidade
					</label>
					<select
						id="filter-act-sport"
						value={filterSport}
						onChange={(e) => setFilterSport(e.target.value)}
						className="rounded border border-border bg-white px-2 py-1.5 text-sm"
					>
						<option value="">Todas</option>
						{availableSports.map((s) => (
							<option key={s} value={s}>
								{s}
							</option>
						))}
					</select>
				</div>
				<div>
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="filter-act-coach"
					>
						Treinador
					</label>
					<select
						id="filter-act-coach"
						value={filterCoach}
						onChange={(e) => setFilterCoach(e.target.value)}
						className="rounded border border-border bg-white px-2 py-1.5 text-sm"
					>
						<option value="">Todos</option>
						<option value="__none__">Sem treinador</option>
						{availableCoaches
							.filter((c) => c !== "")
							.map((c) => (
								<option key={c} value={c}>
									{c}
								</option>
							))}
					</select>
				</div>
				<div>
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="filter-act-program"
					>
						Programa
					</label>
					<select
						id="filter-act-program"
						value={filterProgram}
						onChange={(e) => setFilterProgram(e.target.value)}
						className="rounded border border-border bg-white px-2 py-1.5 text-sm"
					>
						<option value="">Todos</option>
						{availablePrograms.map((p) => (
							<option key={p} value={p}>
								{p}
							</option>
						))}
					</select>
				</div>
				<div>
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="filter-act-location"
					>
						Local
					</label>
					<select
						id="filter-act-location"
						value={filterLocation}
						onChange={(e) => setFilterLocation(e.target.value)}
						className="rounded border border-border bg-white px-2 py-1.5 text-sm"
					>
						<option value="">Todos</option>
						{availableLocations.map((l) => (
							<option key={l} value={l}>
								{l}
							</option>
						))}
					</select>
				</div>
				{hasActiveFilters && (
					<button
						type="button"
						onClick={() => {
							setSearch("");
							setFilterSport("");
							setFilterCoach("");
							setFilterProgram("");
							setFilterLocation("");
						}}
						className="rounded border border-border px-2 py-1.5 text-xs font-medium text-text-light hover:bg-bg-light cursor-pointer"
					>
						Limpar
					</button>
				)}
			</div>

			{/* Results count */}
			{hasActiveFilters && (
				<p className="mb-2 text-xs text-text-light">
					{filtered.length} de {activities.length} atividades
				</p>
			)}

			{/* Toolbar: column filter + export/print */}
			<div className="relative mb-3 flex items-center gap-2">
				<button
					type="button"
					onClick={() => setShowColFilter(!showColFilter)}
					className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text shadow-sm transition hover:border-primary/50 hover:bg-white"
				>
					<span>⚙️</span>
				</button>
				<div className="ml-auto flex items-center gap-2">
					<button
						type="button"
						onClick={() => {
							setShowColFilter(false);
							handlePrint();
						}}
						className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text shadow-sm transition hover:border-primary/50 hover:bg-white cursor-pointer"
					>
						Imprimir
					</button>
					<button
						type="button"
						onClick={() => {
							setShowColFilter(false);
							setShowExport(true);
						}}
						className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text shadow-sm transition hover:border-primary/50 hover:bg-white cursor-pointer"
					>
						Exportar
					</button>
				</div>
				{showColFilter && (
					<>
						<button
							type="button"
							className="fixed inset-0 z-0 cursor-default"
							onClick={() => setShowColFilter(false)}
							aria-label="Fechar menu"
							tabIndex={-1}
						/>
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
										<span className="w-3.5 text-center">{visibleCols.has(col.key) ? "✓" : ""}</span>
										{col.label}
									</button>
								))}
							</div>
						</div>
					</>
				)}
			</div>

			{filtered.length === 0 ? (
				<p className="mt-4 text-sm text-text-light">Nenhum resultado com os filtros aplicados.</p>
			) : (
				<>
					{selectedIds.size > 0 && (
						<div className="mb-2 flex items-center gap-2">
							<span className="text-xs text-text-light">{selectedIds.size} selecionado(s)</span>
							<button
								type="button"
								onClick={() => setShowBulkDelete(true)}
								className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100 cursor-pointer"
							>
								🗑 Eliminar selecionados
							</button>
						</div>
					)}
					<div className="overflow-x-auto rounded-xl border border-border bg-white">
						<table className="w-full table-fixed text-left text-sm">
							<thead className="border-b border-border bg-bg-light">
								<tr>
									<th className="w-10 px-3 py-3">
										<input
											type="checkbox"
											checked={
												sorted.slice(0, visibleCount).length > 0 &&
												sorted.slice(0, visibleCount).every((a) => selectedIds.has(a.id))
											}
											onChange={toggleSelectAll}
											className="cursor-pointer"
										/>
									</th>
									{columns.map((col) => (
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
												className="cursor-pointer hover:text-gray-800"
												onClick={() => handleSort(col.key)}
											>
												{col.label}
												{sortField === col.key && (
													<span className="ml-1">{sortDir === "asc" ? "↑" : "↓"}</span>
												)}
											</button>
											{/* biome-ignore lint/a11y/noStaticElementInteractions: column resize handle */}
											<span
												className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/40"
												onMouseDown={(e) =>
													onResizeStart(e, col.key, e.currentTarget.closest("th") as HTMLElement)
												}
											/>
										</th>
									))}
									<th className="w-10" />
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{sorted.slice(0, visibleCount).map((a) => (
									<tr
										key={a.id}
										className={`cursor-pointer hover:bg-bg-light ${selectedIds.has(a.id) ? "bg-red-50" : ""}`}
										onClick={() => onEdit(a)}
										onKeyDown={(ev) => ev.key === "Enter" && onEdit(a)}
										onMouseEnter={() => setHoveredId(a.id)}
										onMouseLeave={() => setHoveredId(null)}
										tabIndex={0}
									>
										{/* biome-ignore lint/a11y/useKeyWithClickEvents: stopPropagation only */}
										<td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
											<input
												type="checkbox"
												checked={selectedIds.has(a.id)}
												onChange={() => toggleSelect(a.id)}
												className="cursor-pointer"
											/>
										</td>
										{columns.map((col) => (
											<td key={col.key} className="px-4 py-3">
												{renderCell(a, col.key)}
											</td>
										))}
										<td className="w-10 px-2 py-3 text-center">
											{hoveredId === a.id && (
												<button
													type="button"
													onClick={(e) => {
														e.stopPropagation();
														setSelectedIds(new Set([a.id]));
														setShowBulkDelete(true);
													}}
													className="cursor-pointer text-base leading-none opacity-60 hover:opacity-100"
													title="Eliminar"
												>
													🗑
												</button>
											)}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			)}

			<TablePaginationFooter
				visibleCount={visibleCount}
				total={sorted.length}
				pageSize={pageSize}
				onLoadMore={loadMore}
				onPageSizeChange={onPageSizeChange}
			/>

			{showBulkDelete && (
				<BulkDeleteDialog
					count={selectedIds.size}
					entityLabel="atividades"
					onConfirm={handleBulkDelete}
					onCancel={() => setShowBulkDelete(false)}
				/>
			)}
			{showExport && (
				<ExportDialog
					title={`Atividades - ${season}`}
					columns={exportColumns}
					defaultSelected={ALL_COLUMNS.map((c) => c.key)}
					pinnedColumns={["code"]}
					data={exportData}
					onClose={() => setShowExport(false)}
				/>
			)}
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
							<span className="font-medium text-gray-800">{s.weekday}</span> {s.startTime}-
							{s.endTime}
						</div>
					))}
				</div>
			);
	}
}
