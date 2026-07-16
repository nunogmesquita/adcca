import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type AthleteListItem, fetchAthletes } from "../../api/admin";
import { formatSchoolYear } from "../../utils/schoolYear";
import { BulkDeleteDialog } from "./components/BulkDeleteDialog";
import { CreateAthleteForm } from "./components/CreateAthleteForm";
import { type ExportColumn, ExportDialog, printTable } from "./components/ExportDialog";
import { TablePaginationFooter, useTablePagination } from "./components/TablePagination";

type SortField =
	| "name"
	| "birthDate"
	| "gender"
	| "schoolYear"
	| "phone"
	| "isCaldinhasStudent"
	| "parentName"
	| "parentEmail"
	| "enrollmentCount"
	| "activeSports"
	| "siblingCount";
type SortDir = "asc" | "desc";

const PINNED_COLUMNS: { key: SortField; label: string }[] = [{ key: "name", label: "Atleta" }];

const ALL_COLUMNS: { key: SortField; label: string; defaultVisible: boolean }[] = [
	{ key: "birthDate", label: "Nascimento", defaultVisible: true },
	{ key: "gender", label: "Género", defaultVisible: false },
	{ key: "schoolYear", label: "Ano escolar", defaultVisible: true },
	{ key: "phone", label: "Contacto", defaultVisible: false },
	{ key: "isCaldinhasStudent", label: "Aluno CC", defaultVisible: false },
	{ key: "parentName", label: "EE", defaultVisible: true },
	{ key: "parentEmail", label: "Email EE", defaultVisible: false },
	{ key: "activeSports", label: "Modalidades", defaultVisible: true },
	{ key: "enrollmentCount", label: "Inscrições", defaultVisible: true },
	{ key: "siblingCount", label: "Irmãos", defaultVisible: true },
];

export function AdminAthletes() {
	const navigate = useNavigate();
	const [athletes, setAthletes] = useState<AthleteListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [showCreateForm, setShowCreateForm] = useState(false);

	// Search & filter
	const [search, setSearch] = useState("");
	const [filterGender, setFilterGender] = useState("");
	const [filterSchoolYear, setFilterSchoolYear] = useState("");
	const [filterCaldinhas, setFilterCaldinhas] = useState("");
	const [filterSport, setFilterSport] = useState("");

	// Table state
	const [visibleCols, setVisibleCols] = useState<Set<SortField>>(
		new Set(ALL_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key)),
	);
	const [sortField, setSortField] = useState<SortField>("name");
	const [sortDir, setSortDir] = useState<SortDir>("asc");
	const [showColFilter, setShowColFilter] = useState(false);
	const [showExport, setShowExport] = useState(false);
	const [colWidths, setColWidths] = useState<Record<string, number>>({});
	const resizingRef = useRef<{ key: string; startX: number; startWidth: number } | null>(null);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [showBulkDelete, setShowBulkDelete] = useState(false);
	const [hoveredId, setHoveredId] = useState<string | null>(null);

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

	useEffect(() => {
		setLoading(true);
		fetchAthletes()
			.then(setAthletes)
			.catch(() => setAthletes([]))
			.finally(() => setLoading(false));
	}, []);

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

	const availableSchoolYears = useMemo(() => {
		const years = new Set<string>();
		for (const a of athletes) {
			if (a.schoolYear) years.add(a.schoolYear);
		}
		return [...years].sort((a, b) => a.localeCompare(b, "pt"));
	}, [athletes]);

	const availableSports = useMemo(() => {
		const sports = new Set<string>();
		for (const a of athletes) {
			for (const s of a.activeSports) {
				sports.add(s);
			}
		}
		return [...sports].sort((a, b) => a.localeCompare(b, "pt"));
	}, [athletes]);

	const filtered = useMemo(() => {
		return athletes.filter((a) => {
			if (search) {
				const q = search.toLowerCase();
				const matches =
					a.name.toLowerCase().includes(q) ||
					a.parentName.toLowerCase().includes(q) ||
					a.parentEmail.toLowerCase().includes(q);
				if (!matches) return false;
			}
			if (filterGender && a.gender !== filterGender) return false;
			if (filterSchoolYear && a.schoolYear !== filterSchoolYear) return false;
			if (filterCaldinhas === "yes" && !a.isCaldinhasStudent) return false;
			if (filterCaldinhas === "no" && a.isCaldinhasStudent) return false;
			if (filterSport && !a.activeSports.includes(filterSport)) return false;
			return true;
		});
	}, [athletes, search, filterGender, filterSchoolYear, filterCaldinhas, filterSport]);

	const sorted = useMemo(() => {
		return [...filtered].sort((a, b) => {
			const aVal = getSortValue(a, sortField);
			const bVal = getSortValue(b, sortField);
			const cmp = aVal.localeCompare(bVal, "pt", { numeric: true });
			return sortDir === "asc" ? cmp : -cmp;
		});
	}, [filtered, sortField, sortDir]);

	const hasActiveFilters = !!(
		search ||
		filterGender ||
		filterSchoolYear ||
		filterCaldinhas ||
		filterSport
	);

	const columns = [...PINNED_COLUMNS, ...ALL_COLUMNS.filter((c) => visibleCols.has(c.key))];

	const { visibleCount, pageSize, onPageSizeChange, loadMore } = useTablePagination(sorted.length);

	// Export columns and data
	const exportColumns: ExportColumn[] = [
		{ key: "name", label: "Atleta" },
		{ key: "birthDate", label: "Nascimento" },
		{ key: "gender", label: "Género" },
		{ key: "schoolYear", label: "Ano escolar" },
		{ key: "phone", label: "Contacto" },
		{ key: "isCaldinhasStudent", label: "Aluno CC" },
		{ key: "parentName", label: "EE" },
		{ key: "parentEmail", label: "Email EE" },
		{ key: "activeSports", label: "Modalidades" },
		{ key: "enrollmentCount", label: "Inscrições" },
		{ key: "siblingCount", label: "Irmãos" },
	];

	const exportData = useMemo(() => {
		return filtered.map((a) => ({
			name: a.name,
			birthDate: a.birthDate,
			gender: a.gender === "M" ? "Masculino" : "Feminino",
			schoolYear: formatSchoolYear(a.schoolYear),
			phone: a.phone ?? "",
			isCaldinhasStudent: a.isCaldinhasStudent ? "Sim" : "Não",
			parentName: a.parentName,
			parentEmail: a.parentEmail,
			activeSports: a.activeSports.join(", "),
			enrollmentCount: String(a.enrollmentCount),
			siblingCount: String(a.siblingCount),
		}));
	}, [filtered]);

	const defaultExportCols = [...PINNED_COLUMNS, ...ALL_COLUMNS.filter((c) => c.defaultVisible)].map(
		(c) => c.key,
	);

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
		setAthletes((prev) => prev.filter((a) => !selectedIds.has(a.id)));
		setSelectedIds(new Set());
		setShowBulkDelete(false);
	}

	function handlePrint() {
		const visibleExportCols = exportColumns.filter(
			(c) => visibleCols.has(c.key as SortField) || c.key === "name",
		);
		printTable("Atletas", visibleExportCols, exportData);
	}

	if (showCreateForm) {
		return (
			<CreateAthleteForm
				onSave={(id) => {
					setShowCreateForm(false);
					navigate(`/admin/athletes/${id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-gray-800">Atletas</h1>
					<p className="mt-1 text-sm text-text-light">Lista de todos os atletas registados</p>
				</div>
				<button
					type="button"
					onClick={() => setShowCreateForm(true)}
					className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
				>
					+ Novo atleta
				</button>
			</div>

			{loading ? (
				<p className="mt-6 text-sm text-text-light">A carregar...</p>
			) : athletes.length === 0 ? (
				<p className="mt-6 text-sm text-text-light">Nenhum atleta registado.</p>
			) : (
				<div className="mt-6">
					{/* Search & Filters */}
					<div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-white p-3">
						<div className="flex-1 min-w-[200px]">
							<label
								className="mb-1 block text-xs font-medium text-text-light"
								htmlFor="athlete-search"
							>
								Pesquisar
							</label>
							<input
								id="athlete-search"
								type="text"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								placeholder="Nome do atleta ou EE..."
								className="w-full rounded border border-border bg-white px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
							/>
						</div>
						<div>
							<label
								className="mb-1 block text-xs font-medium text-text-light"
								htmlFor="filter-sport"
							>
								Modalidade
							</label>
							<select
								id="filter-sport"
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
								htmlFor="filter-gender"
							>
								Género
							</label>
							<select
								id="filter-gender"
								value={filterGender}
								onChange={(e) => setFilterGender(e.target.value)}
								className="rounded border border-border bg-white px-2 py-1.5 text-sm"
							>
								<option value="">Todos</option>
								<option value="M">Masculino</option>
								<option value="F">Feminino</option>
							</select>
						</div>
						<div>
							<label
								className="mb-1 block text-xs font-medium text-text-light"
								htmlFor="filter-school-year"
							>
								Ano escolar
							</label>
							<select
								id="filter-school-year"
								value={filterSchoolYear}
								onChange={(e) => setFilterSchoolYear(e.target.value)}
								className="rounded border border-border bg-white px-2 py-1.5 text-sm"
							>
								<option value="">Todos</option>
								{availableSchoolYears.map((sy) => (
									<option key={sy} value={sy}>
										{formatSchoolYear(sy)}
									</option>
								))}
							</select>
						</div>
						<div>
							<label
								className="mb-1 block text-xs font-medium text-text-light"
								htmlFor="filter-caldinhas"
							>
								Aluno CC
							</label>
							<select
								id="filter-caldinhas"
								value={filterCaldinhas}
								onChange={(e) => setFilterCaldinhas(e.target.value)}
								className="rounded border border-border bg-white px-2 py-1.5 text-sm"
							>
								<option value="">Todos</option>
								<option value="yes">Sim</option>
								<option value="no">Não</option>
							</select>
						</div>
						{hasActiveFilters && (
							<button
								type="button"
								onClick={() => {
									setSearch("");
									setFilterGender("");
									setFilterSchoolYear("");
									setFilterCaldinhas("");
									setFilterSport("");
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
							{filtered.length} de {athletes.length} atletas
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
								{/* biome-ignore lint/a11y/useKeyWithClickEvents: overlay dismiss */}
								{/* biome-ignore lint/a11y/noStaticElementInteractions: overlay dismiss */}
								<div
									className="fixed inset-0 z-0 cursor-default"
									onClick={() => setShowColFilter(false)}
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
												<span className="w-3.5 text-center">
													{visibleCols.has(col.key) ? "✓" : ""}
												</span>
												{col.label}
											</button>
										))}
									</div>
								</div>
							</>
						)}
					</div>

					{filtered.length === 0 ? (
						<p className="mt-4 text-sm text-text-light">
							Nenhum resultado com os filtros aplicados.
						</p>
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
															onResizeStart(
																e,
																col.key,
																e.currentTarget.closest("th") as HTMLElement,
															)
														}
													/>
												</th>
											))}
											<th className="w-10" />
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{sorted.slice(0, visibleCount).map((athlete) => (
											<tr
												key={athlete.id}
												onClick={() => navigate(`/admin/athletes/${athlete.id}`)}
												onMouseEnter={() => setHoveredId(athlete.id)}
												onMouseLeave={() => setHoveredId(null)}
												className={`cursor-pointer hover:bg-bg-light ${selectedIds.has(athlete.id) ? "bg-red-50" : ""}`}
											>
												{/* biome-ignore lint/a11y/useKeyWithClickEvents: stopPropagation only */}
												<td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
													<input
														type="checkbox"
														checked={selectedIds.has(athlete.id)}
														onChange={() => toggleSelect(athlete.id)}
														className="cursor-pointer"
													/>
												</td>
												{columns.map((col) => (
													<td key={col.key} className="px-4 py-3">
														{renderCell(athlete, col.key)}
													</td>
												))}
												<td className="w-10 px-2 py-3 text-center">
													{hoveredId === athlete.id && (
														<button
															type="button"
															onClick={(e) => {
																e.stopPropagation();
																setSelectedIds(new Set([athlete.id]));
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
				</div>
			)}

			{showBulkDelete && (
				<BulkDeleteDialog
					count={selectedIds.size}
					entityLabel="atletas"
					onConfirm={handleBulkDelete}
					onCancel={() => setShowBulkDelete(false)}
				/>
			)}
			{showExport && (
				<ExportDialog
					title="Atletas"
					columns={exportColumns}
					defaultSelected={defaultExportCols}
					pinnedColumns={["name"]}
					data={exportData}
					onClose={() => setShowExport(false)}
				/>
			)}
		</div>
	);
}

function getSortValue(a: AthleteListItem, field: SortField): string {
	switch (field) {
		case "name":
			return a.name;
		case "birthDate":
			return a.birthDate;
		case "gender":
			return a.gender;
		case "schoolYear":
			return a.schoolYear ?? "";
		case "phone":
			return a.phone ?? "";
		case "isCaldinhasStudent":
			return a.isCaldinhasStudent ? "1" : "0";
		case "parentName":
			return a.parentName;
		case "parentEmail":
			return a.parentEmail;
		case "enrollmentCount":
			return String(a.enrollmentCount).padStart(5, "0");
		case "activeSports":
			return a.activeSports.join(", ");
		case "siblingCount":
			return String(a.siblingCount).padStart(5, "0");
	}
}

function renderCell(a: AthleteListItem, field: SortField) {
	switch (field) {
		case "name":
			return <span className="font-medium text-gray-800">{a.name}</span>;
		case "birthDate":
			return <span className="text-text-light">{a.birthDate}</span>;
		case "gender":
			return a.gender === "M" ? "Masculino" : "Feminino";
		case "schoolYear":
			return a.schoolYear ? (
				formatSchoolYear(a.schoolYear)
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return a.phone ?? <span className="text-text-light">—</span>;
		case "isCaldinhasStudent":
			return a.isCaldinhasStudent ? "Sim" : "Não";
		case "parentName":
			return a.parentName;
		case "parentEmail":
			return <span className="block truncate text-text-light">{a.parentEmail}</span>;
		case "activeSports":
			return a.activeSports.length > 0 ? (
				<div className="flex flex-wrap gap-1">
					{a.activeSports.map((sport) => (
						<span
							key={sport}
							className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
						>
							{sport}
						</span>
					))}
				</div>
			) : (
				<span className="text-text-light">—</span>
			);
		case "enrollmentCount":
			return <span className="text-text-light">{a.enrollmentCount}</span>;
		case "siblingCount":
			return a.siblingCount > 0 ? (
				<span className="inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
					{a.siblingCount}
				</span>
			) : (
				<span className="text-text-light">—</span>
			);
	}
}
