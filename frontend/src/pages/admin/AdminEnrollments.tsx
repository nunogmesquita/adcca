import { useEffect, useMemo, useRef, useState } from "react";
import {
	activateSeason,
	type EnrollmentSubmissionAdmin,
	fetchAdminEnrollments,
	fetchSeasons,
	type Season,
} from "../../api/admin";
import { formatSchoolYear } from "../../utils/schoolYear";
import { BulkDeleteDialog } from "./components/BulkDeleteDialog";
import { CreateSeasonDialog } from "./components/CreateSeasonDialog";
import { EnrollmentForm } from "./components/EnrollmentForm";
import { type ExportColumn, ExportDialog, printTable } from "./components/ExportDialog";
import { SeasonSelector } from "./components/SeasonSelector";
import { TablePaginationFooter, useTablePagination } from "./components/TablePagination";

type SortField =
	| "athleteName"
	| "birthDate"
	| "gender"
	| "schoolYear"
	| "phone"
	| "nif"
	| "cc"
	| "niss"
	| "healthNumber"
	| "address"
	| "zipCode"
	| "city"
	| "height"
	| "weight"
	| "isCaldinhasStudent"
	| "parentName"
	| "parentEmail"
	| "selections"
	| "hasSibling"
	| "isCoachChild"
	| "createdAt";
type SortDir = "asc" | "desc";

const PINNED_COLUMNS: { key: SortField; label: string }[] = [
	{ key: "athleteName", label: "Atleta" },
];

const ALL_COLUMNS: { key: SortField; label: string; defaultVisible: boolean }[] = [
	{ key: "birthDate", label: "Nascimento", defaultVisible: true },
	{ key: "gender", label: "Género", defaultVisible: false },
	{ key: "schoolYear", label: "Ano escolar", defaultVisible: true },
	{ key: "phone", label: "Contacto", defaultVisible: false },
	{ key: "nif", label: "NIF", defaultVisible: false },
	{ key: "cc", label: "CC", defaultVisible: false },
	{ key: "niss", label: "NISS", defaultVisible: false },
	{ key: "healthNumber", label: "Utente", defaultVisible: false },
	{ key: "address", label: "Morada", defaultVisible: false },
	{ key: "zipCode", label: "Código Postal", defaultVisible: false },
	{ key: "city", label: "Localidade", defaultVisible: false },
	{ key: "height", label: "Altura", defaultVisible: false },
	{ key: "weight", label: "Peso", defaultVisible: false },
	{ key: "isCaldinhasStudent", label: "Aluno CC", defaultVisible: false },
	{ key: "parentName", label: "EE", defaultVisible: true },
	{ key: "parentEmail", label: "Email", defaultVisible: true },
	{ key: "selections", label: "Atividades", defaultVisible: true },
	{ key: "hasSibling", label: "Irmão Inscrito", defaultVisible: false },
	{ key: "isCoachChild", label: "Filho treinador", defaultVisible: false },
	{ key: "createdAt", label: "Data inscrição", defaultVisible: true },
];

export function AdminEnrollments() {
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState<string>("");
	const [enrollments, setEnrollments] = useState<EnrollmentSubmissionAdmin[]>([]);
	const [loading, setLoading] = useState(true);

	// CRUD state
	const [editingEnrollment, setEditingEnrollment] = useState<EnrollmentSubmissionAdmin | null>(
		null,
	);
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showCreateSeason, setShowCreateSeason] = useState(false);
	const [showExport, setShowExport] = useState(false);

	// Search & filter state
	const [search, setSearch] = useState("");
	const [filterSport, setFilterSport] = useState("");
	const [filterGender, setFilterGender] = useState("");
	const [filterSchoolYear, setFilterSchoolYear] = useState("");
	const [filterSibling, setFilterSibling] = useState("");
	const [filterCoachChild, setFilterCoachChild] = useState("");

	// Table state
	const [visibleCols, setVisibleCols] = useState<Set<SortField>>(
		new Set(ALL_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key)),
	);
	const [sortField, setSortField] = useState<SortField>("createdAt");
	const [sortDir, setSortDir] = useState<SortDir>("desc");
	const [showColFilter, setShowColFilter] = useState(false);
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

	// Load seasons on mount
	useEffect(() => {
		fetchSeasons().then((data) => {
			setSeasons(data);
			const active = data.find((s) => s.active);
			if (active) setSelectedSeason(active.name);
		});
	}, []);

	// Load enrollments when season changes
	useEffect(() => {
		if (!selectedSeason) return;
		setLoading(true);
		fetchAdminEnrollments(selectedSeason)
			.then(setEnrollments)
			.catch(() => setEnrollments([]))
			.finally(() => setLoading(false));
	}, [selectedSeason]);

	function refreshEnrollments() {
		if (!selectedSeason) return;
		fetchAdminEnrollments(selectedSeason).then(setEnrollments);
	}

	function refreshSeasons() {
		fetchSeasons().then(setSeasons);
	}

	async function handleActivate(seasonId: string) {
		await activateSeason(seasonId);
		refreshSeasons();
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

	// Derive available filter options from data
	const availableSports = useMemo(() => {
		const sports = new Set<string>();
		for (const e of enrollments) {
			for (const s of e.selections) {
				sports.add(s.sport);
			}
		}
		return [...sports].sort((a, b) => a.localeCompare(b, "pt"));
	}, [enrollments]);

	const availableSchoolYears = useMemo(() => {
		const years = new Set<string>();
		for (const e of enrollments) {
			if (e.athlete.schoolYear) years.add(e.athlete.schoolYear);
		}
		return [...years].sort((a, b) => a.localeCompare(b, "pt"));
	}, [enrollments]);

	// Filter + sort
	const filtered = useMemo(() => {
		const searchLower = search.toLowerCase().trim();

		return enrollments.filter((e) => {
			// Text search (athlete name or parent name)
			if (searchLower) {
				const nameMatch = e.athlete.name.toLowerCase().includes(searchLower);
				const parentMatch = e.parentName.toLowerCase().includes(searchLower);
				if (!nameMatch && !parentMatch) return false;
			}

			// Sport filter
			if (filterSport) {
				const hasSport = e.selections.some((s) => s.sport === filterSport);
				if (!hasSport) return false;
			}

			// Gender filter
			if (filterGender && e.athlete.gender !== filterGender) return false;

			// School year filter
			if (filterSchoolYear && e.athlete.schoolYear !== filterSchoolYear) return false;

			// Sibling filter
			if (filterSibling === "yes" && !e.hasSibling) return false;
			if (filterSibling === "no" && e.hasSibling) return false;

			// Coach child filter
			if (filterCoachChild === "yes" && !e.isCoachChild) return false;
			if (filterCoachChild === "no" && e.isCoachChild) return false;

			return true;
		});
	}, [
		enrollments,
		search,
		filterSport,
		filterGender,
		filterSchoolYear,
		filterSibling,
		filterCoachChild,
	]);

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
		filterSport ||
		filterGender ||
		filterSchoolYear ||
		filterSibling ||
		filterCoachChild
	);

	const columns = [...PINNED_COLUMNS, ...ALL_COLUMNS.filter((c) => visibleCols.has(c.key))];

	const { visibleCount, pageSize, onPageSizeChange, loadMore } = useTablePagination(sorted.length);

	// Export columns and data
	const exportColumns: ExportColumn[] = [
		{ key: "athleteName", label: "Atleta" },
		{ key: "birthDate", label: "Nascimento" },
		{ key: "gender", label: "Género" },
		{ key: "schoolYear", label: "Ano escolar" },
		{ key: "phone", label: "Contacto" },
		{ key: "nif", label: "NIF" },
		{ key: "cc", label: "CC" },
		{ key: "niss", label: "NISS" },
		{ key: "healthNumber", label: "Utente" },
		{ key: "address", label: "Morada" },
		{ key: "zipCode", label: "Código Postal" },
		{ key: "city", label: "Localidade" },
		{ key: "height", label: "Altura" },
		{ key: "weight", label: "Peso" },
		{ key: "isCaldinhasStudent", label: "Aluno CC" },
		{ key: "parentName", label: "EE" },
		{ key: "parentEmail", label: "Email EE" },
		{ key: "selections", label: "Atividades" },
		{ key: "hasSibling", label: "Irmão Inscrito" },
		{ key: "isCoachChild", label: "Filho treinador" },
		{ key: "createdAt", label: "Data inscrição" },
	];

	const exportData = useMemo(() => {
		return filtered.map((e) => ({
			athleteName: e.athlete.name,
			birthDate: e.athlete.birthDate,
			gender: e.athlete.gender === "M" ? "Masculino" : "Feminino",
			schoolYear: formatSchoolYear(e.athlete.schoolYear),
			phone: e.athlete.phone ?? "",
			nif: e.athlete.nif ?? "",
			cc: e.athlete.cc ?? "",
			niss: e.athlete.niss ?? "",
			healthNumber: e.athlete.healthNumber ?? "",
			address: e.athlete.address ?? "",
			zipCode: e.athlete.zipCode ?? "",
			city: e.athlete.city ?? "",
			height: e.athlete.height ? `${e.athlete.height}` : "",
			weight: e.athlete.weight ? `${e.athlete.weight}` : "",
			isCaldinhasStudent: e.athlete.isCaldinhasStudent ? "Sim" : "Não",
			parentName: e.parentName,
			parentEmail: e.parentEmail,
			selections: e.selections.map((s) => s.assignedActivityCode ?? s.sport).join(", "),
			hasSibling: e.hasSibling ? "Sim" : "Não",
			isCoachChild: e.isCoachChild ? "Sim" : "Não",
			createdAt: new Date(e.createdAt).toLocaleDateString("pt-PT"),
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
		const pageIds = sorted.slice(0, visibleCount).map((e) => e.id);
		const allSelected = pageIds.every((id) => selectedIds.has(id));
		if (allSelected) setSelectedIds(new Set());
		else setSelectedIds(new Set(pageIds));
	}

	function handleBulkDelete() {
		setEnrollments((prev) => prev.filter((e) => !selectedIds.has(e.id)));
		setSelectedIds(new Set());
		setShowBulkDelete(false);
	}

	function handlePrint() {
		const visibleExportCols = exportColumns.filter(
			(c) => visibleCols.has(c.key as SortField) || c.key === "athleteName",
		);
		printTable(`Inscrições - ${selectedSeason}`, visibleExportCols, exportData);
	}

	// Show form if creating or editing
	if (showCreateForm || editingEnrollment) {
		return (
			<EnrollmentForm
				season={selectedSeason}
				enrollment={editingEnrollment}
				onSave={() => {
					setShowCreateForm(false);
					setEditingEnrollment(null);
					refreshEnrollments();
				}}
				onCancel={() => {
					setShowCreateForm(false);
					setEditingEnrollment(null);
				}}
			/>
		);
	}

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-gray-800">Inscrições</h1>
					<p className="mt-1 text-sm text-text-light">Gestão de inscrições por época</p>
				</div>
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={() => setShowCreateForm(true)}
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
					>
						+ Criar inscrição
					</button>
				</div>
			</div>

			<SeasonSelector
				seasons={seasons}
				selected={selectedSeason}
				onSelect={setSelectedSeason}
				onActivate={handleActivate}
				onCreateSeason={() => setShowCreateSeason(true)}
			/>

			{loading ? (
				<p className="mt-6 text-sm text-text-light">A carregar...</p>
			) : enrollments.length === 0 ? (
				<p className="mt-6 text-sm text-text-light">Nenhuma inscrição nesta época.</p>
			) : (
				<div className="mt-6">
					{/* Search & Filters */}
					<div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-white p-3">
						<div className="flex-1 min-w-[200px]">
							<label
								className="mb-1 block text-xs font-medium text-text-light"
								htmlFor="enrollment-search"
							>
								Pesquisar
							</label>
							<input
								id="enrollment-search"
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
								htmlFor="filter-sibling"
							>
								Irmão
							</label>
							<select
								id="filter-sibling"
								value={filterSibling}
								onChange={(e) => setFilterSibling(e.target.value)}
								className="rounded border border-border bg-white px-2 py-1.5 text-sm"
							>
								<option value="">Todos</option>
								<option value="yes">Sim</option>
								<option value="no">Não</option>
							</select>
						</div>
						<div>
							<label
								className="mb-1 block text-xs font-medium text-text-light"
								htmlFor="filter-coach-child"
							>
								Filho trein.
							</label>
							<select
								id="filter-coach-child"
								value={filterCoachChild}
								onChange={(e) => setFilterCoachChild(e.target.value)}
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
									setFilterSport("");
									setFilterGender("");
									setFilterSchoolYear("");
									setFilterSibling("");
									setFilterCoachChild("");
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
							{filtered.length} de {enrollments.length} inscrições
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
														sorted.slice(0, visibleCount).every((e) => selectedIds.has(e.id))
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
										{sorted.slice(0, visibleCount).map((e) => (
											<tr
												key={e.id}
												className={`cursor-pointer hover:bg-bg-light ${selectedIds.has(e.id) ? "bg-red-50" : ""}`}
												onClick={() => setEditingEnrollment(e)}
												onKeyDown={(ev) => ev.key === "Enter" && setEditingEnrollment(e)}
												onMouseEnter={() => setHoveredId(e.id)}
												onMouseLeave={() => setHoveredId(null)}
												tabIndex={0}
											>
												{/* biome-ignore lint/a11y/useKeyWithClickEvents: stopPropagation only */}
												<td className="px-3 py-3" onClick={(ev) => ev.stopPropagation()}>
													<input
														type="checkbox"
														checked={selectedIds.has(e.id)}
														onChange={() => toggleSelect(e.id)}
														className="cursor-pointer"
													/>
												</td>
												{columns.map((col) => (
													<td key={col.key} className="px-4 py-3">
														{renderCell(e, col.key)}
													</td>
												))}
												<td className="w-10 px-2 py-3 text-center">
													{hoveredId === e.id && (
														<button
															type="button"
															onClick={(ev) => {
																ev.stopPropagation();
																setSelectedIds(new Set([e.id]));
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
					entityLabel="inscrições"
					onConfirm={handleBulkDelete}
					onCancel={() => setShowBulkDelete(false)}
				/>
			)}
			{showCreateSeason && (
				<CreateSeasonDialog
					seasons={seasons}
					activities={[]}
					onCreated={() => {
						setShowCreateSeason(false);
						refreshSeasons();
					}}
					onClose={() => setShowCreateSeason(false)}
				/>
			)}

			{showExport && (
				<ExportDialog
					title={`Inscrições - ${selectedSeason}`}
					columns={exportColumns}
					defaultSelected={defaultExportCols}
					pinnedColumns={["athleteName"]}
					data={exportData}
					onClose={() => setShowExport(false)}
				/>
			)}
		</div>
	);
}

function getSortValue(e: EnrollmentSubmissionAdmin, field: SortField): string {
	switch (field) {
		case "athleteName":
			return e.athlete.name;
		case "birthDate":
			return e.athlete.birthDate;
		case "gender":
			return e.athlete.gender;
		case "schoolYear":
			return e.athlete.schoolYear ?? "";
		case "phone":
			return e.athlete.phone ?? "";
		case "nif":
			return e.athlete.nif ?? "";
		case "cc":
			return e.athlete.cc ?? "";
		case "niss":
			return e.athlete.niss ?? "";
		case "healthNumber":
			return e.athlete.healthNumber ?? "";
		case "address":
			return e.athlete.address ?? "";
		case "zipCode":
			return e.athlete.zipCode ?? "";
		case "city":
			return e.athlete.city ?? "";
		case "height":
			return String(e.athlete.height ?? "");
		case "weight":
			return String(e.athlete.weight ?? "");
		case "isCaldinhasStudent":
			return e.athlete.isCaldinhasStudent ? "1" : "0";
		case "parentName":
			return e.parentName;
		case "parentEmail":
			return e.parentEmail;
		case "selections":
			return e.selections.map((s) => s.assignedActivityCode ?? s.sport).join(", ");
		case "hasSibling":
			return e.hasSibling ? "1" : "0";
		case "isCoachChild":
			return e.isCoachChild ? "1" : "0";
		case "createdAt":
			return e.createdAt;
	}
}

function renderCell(e: EnrollmentSubmissionAdmin, field: SortField) {
	switch (field) {
		case "athleteName":
			return <span className="font-medium text-gray-800">{e.athlete.name}</span>;
		case "birthDate":
			return (
				<span className="text-text-light">
					{new Date(e.athlete.birthDate).toLocaleDateString("pt-PT")}
				</span>
			);
		case "gender":
			return e.athlete.gender === "M" ? "Masculino" : "Feminino";
		case "schoolYear":
			return e.athlete.schoolYear ? (
				formatSchoolYear(e.athlete.schoolYear)
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return e.athlete.phone ?? <span className="text-text-light">—</span>;
		case "nif":
			return e.athlete.nif ?? <span className="text-text-light">—</span>;
		case "cc":
			return e.athlete.cc ?? <span className="text-text-light">—</span>;
		case "niss":
			return e.athlete.niss ?? <span className="text-text-light">—</span>;
		case "healthNumber":
			return e.athlete.healthNumber ?? <span className="text-text-light">—</span>;
		case "address":
			return e.athlete.address ?? <span className="text-text-light">—</span>;
		case "zipCode":
			return e.athlete.zipCode ?? <span className="text-text-light">—</span>;
		case "city":
			return e.athlete.city ?? <span className="text-text-light">—</span>;
		case "height":
			return e.athlete.height ? (
				`${e.athlete.height} cm`
			) : (
				<span className="text-text-light">—</span>
			);
		case "weight":
			return e.athlete.weight ? (
				`${e.athlete.weight} kg`
			) : (
				<span className="text-text-light">—</span>
			);
		case "isCaldinhasStudent":
			return e.athlete.isCaldinhasStudent ? "Sim" : "Não";
		case "parentName":
			return e.parentName;
		case "parentEmail":
			return (
				<span className="block truncate text-text-light" title={e.parentEmail}>
					{e.parentEmail}
				</span>
			);
		case "selections":
			return (
				<div className="flex flex-wrap gap-1">
					{e.selections.map((s) => (
						<span
							key={s.enrollmentId}
							className="group relative cursor-default rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
						>
							{s.assignedActivityCode ?? s.sport}
							<span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs font-normal text-white opacity-0 transition-opacity group-hover:opacity-100">
								{s.sport} · {s.levelGroup}
							</span>
						</span>
					))}
				</div>
			);
		case "hasSibling":
			return e.hasSibling ? "Sim" : "Não";
		case "isCoachChild":
			return e.isCoachChild ? "Sim" : "Não";
		case "createdAt":
			return (
				<span className="text-text-light">{new Date(e.createdAt).toLocaleDateString("pt-PT")}</span>
			);
	}
}
