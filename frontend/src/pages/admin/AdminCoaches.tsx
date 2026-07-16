import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type Coach, fetchCoaches } from "../../api/admin";
import { BulkDeleteDialog } from "./components/BulkDeleteDialog";
import { CreateCoachForm } from "./components/CreateCoachForm";
import { type ExportColumn, ExportDialog, printTable } from "./components/ExportDialog";

type SortField = "name" | "birthDate" | "phone" | "email" | "specialities";
type SortDir = "asc" | "desc";

const PINNED_COLUMNS: { key: SortField; label: string }[] = [{ key: "name", label: "Nome" }];

const ALL_COLUMNS: { key: SortField; label: string; defaultVisible: boolean }[] = [
	{ key: "specialities", label: "Modalidades", defaultVisible: true },
	{ key: "birthDate", label: "Nascimento", defaultVisible: true },
	{ key: "phone", label: "Contacto", defaultVisible: true },
	{ key: "email", label: "Email", defaultVisible: true },
];

export function AdminCoaches() {
	const navigate = useNavigate();
	const [coaches, setCoaches] = useState<Coach[]>([]);
	const [loading, setLoading] = useState(true);
	const [showCreateForm, setShowCreateForm] = useState(false);

	const [search, setSearch] = useState("");
	const [filterSpeciality, setFilterSpeciality] = useState("");

	const [visibleCols, setVisibleCols] = useState<Set<SortField>>(
		new Set(ALL_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key)),
	);
	const [sortField, setSortField] = useState<SortField>("name");
	const [sortDir, setSortDir] = useState<SortDir>("asc");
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

	useEffect(() => {
		setLoading(true);
		fetchCoaches()
			.then(setCoaches)
			.catch(() => setCoaches([]))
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

	const availableSpecialities = useMemo(() => {
		const set = new Set<string>();
		for (const c of coaches) {
			for (const s of c.specialities) set.add(s);
		}
		return [...set].sort((a, b) => a.localeCompare(b, "pt"));
	}, [coaches]);

	const filtered = useMemo(() => {
		return coaches.filter((c) => {
			if (search) {
				const q = search.toLowerCase();
				if (!c.name.toLowerCase().includes(q) && !(c.email ?? "").toLowerCase().includes(q))
					return false;
			}
			if (filterSpeciality && !c.specialities.includes(filterSpeciality)) return false;
			return true;
		});
	}, [coaches, search, filterSpeciality]);

	const sorted = useMemo(() => {
		return [...filtered].sort((a, b) => {
			const aVal = getSortValue(a, sortField);
			const bVal = getSortValue(b, sortField);
			const cmp = aVal.localeCompare(bVal, "pt", { numeric: true });
			return sortDir === "asc" ? cmp : -cmp;
		});
	}, [filtered, sortField, sortDir]);

	const hasActiveFilters = !!(search || filterSpeciality);
	const columns = [...PINNED_COLUMNS, ...ALL_COLUMNS.filter((c) => visibleCols.has(c.key))];

	const [showExport, setShowExport] = useState(false);

	const exportColumns: ExportColumn[] = [
		{ key: "name", label: "Nome" },
		{ key: "specialities", label: "Especialidades" },
		{ key: "birthDate", label: "Nascimento" },
		{ key: "phone", label: "Contacto" },
		{ key: "email", label: "Email" },
	];

	const exportData = useMemo(
		() =>
			filtered.map((c) => ({
				name: c.name,
				specialities: c.specialities.join(", "),
				birthDate: c.birthDate ? new Date(c.birthDate).toLocaleDateString("pt-PT") : "",
				phone: c.phone ?? "",
				email: c.email ?? "",
			})),
		[filtered],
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
		const allSelected = sorted.every((c) => selectedIds.has(c.id));
		if (allSelected) setSelectedIds(new Set());
		else setSelectedIds(new Set(sorted.map((c) => c.id)));
	}

	function handleBulkDelete() {
		setCoaches((prev) => prev.filter((c) => !selectedIds.has(c.id)));
		setSelectedIds(new Set());
		setShowBulkDelete(false);
	}

	function handlePrint() {
		const visibleExportCols = exportColumns.filter(
			(c) => visibleCols.has(c.key as SortField) || c.key === "name",
		);
		printTable("Equipa T\u00e9cnica", visibleExportCols, exportData);
	}

	if (showCreateForm) {
		return (
			<CreateCoachForm
				onSave={(id) => {
					setShowCreateForm(false);
					navigate(`/admin/equipa-tecnica/${id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-gray-800">Equipa Técnica</h1>
					<p className="mt-1 text-sm text-text-light">Lista de todos os treinadores registados</p>
				</div>
				<button
					type="button"
					onClick={() => setShowCreateForm(true)}
					className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
				>
					+ Novo treinador
				</button>
			</div>

			{loading ? (
				<p className="mt-6 text-sm text-text-light">A carregar...</p>
			) : coaches.length === 0 ? (
				<p className="mt-6 text-sm text-text-light">Nenhum treinador registado.</p>
			) : (
				<div className="mt-6">
					{/* Search & Filters */}
					<div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-white p-3">
						<div className="flex-1 min-w-[200px]">
							<label
								className="mb-1 block text-xs font-medium text-text-light"
								htmlFor="coach-search"
							>
								Pesquisar
							</label>
							<input
								id="coach-search"
								type="text"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								placeholder="Nome ou email..."
								className="w-full rounded border border-border bg-white px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
							/>
						</div>
						<div>
							<label
								className="mb-1 block text-xs font-medium text-text-light"
								htmlFor="filter-speciality"
							>
								Especialidade
							</label>
							<select
								id="filter-speciality"
								value={filterSpeciality}
								onChange={(e) => setFilterSpeciality(e.target.value)}
								className="rounded border border-border bg-white px-2 py-1.5 text-sm"
							>
								<option value="">Todas</option>
								{availableSpecialities.map((s) => (
									<option key={s} value={s}>
										{s}
									</option>
								))}
							</select>
						</div>
						{hasActiveFilters && (
							<button
								type="button"
								onClick={() => {
									setSearch("");
									setFilterSpeciality("");
								}}
								className="rounded border border-border px-2 py-1.5 text-xs font-medium text-text-light hover:bg-bg-light cursor-pointer"
							>
								Limpar
							</button>
						)}
					</div>

					{hasActiveFilters && (
						<p className="mb-2 text-xs text-text-light">
							{filtered.length} de {coaches.length} treinadores
						</p>
					)}

					{/* Toolbar */}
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
													checked={sorted.length > 0 && sorted.every((c) => selectedIds.has(c.id))}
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
										{sorted.map((coach) => (
											<tr
												key={coach.id}
												onClick={() => navigate(`/admin/equipa-tecnica/${coach.id}`)}
												onMouseEnter={() => setHoveredId(coach.id)}
												onMouseLeave={() => setHoveredId(null)}
												className={`cursor-pointer hover:bg-bg-light ${selectedIds.has(coach.id) ? "bg-red-50" : ""}`}
											>
												{/* biome-ignore lint/a11y/useKeyWithClickEvents: stopPropagation only */}
												<td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
													<input
														type="checkbox"
														checked={selectedIds.has(coach.id)}
														onChange={() => toggleSelect(coach.id)}
														className="cursor-pointer"
													/>
												</td>
												{columns.map((col) => (
													<td key={col.key} className="px-4 py-3">
														{renderCell(coach, col.key)}
													</td>
												))}
												<td className="w-10 px-2 py-3 text-center">
													{hoveredId === coach.id && (
														<button
															type="button"
															onClick={(e) => {
																e.stopPropagation();
																setSelectedIds(new Set([coach.id]));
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
				</div>
			)}
			{showBulkDelete && (
				<BulkDeleteDialog
					count={selectedIds.size}
					entityLabel="treinadores"
					onConfirm={handleBulkDelete}
					onCancel={() => setShowBulkDelete(false)}
				/>
			)}
			{showExport && (
				<ExportDialog
					title="Equipa Técnica"
					columns={exportColumns}
					defaultSelected={[
						"name",
						...ALL_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key),
					]}
					pinnedColumns={["name"]}
					data={exportData}
					onClose={() => setShowExport(false)}
				/>
			)}
		</div>
	);
}

function getSortValue(c: Coach, field: SortField): string {
	switch (field) {
		case "name":
			return c.name;
		case "birthDate":
			return c.birthDate ?? "";
		case "phone":
			return c.phone ?? "";
		case "email":
			return c.email ?? "";
		case "specialities":
			return c.specialities.join(", ");
	}
}

function renderCell(c: Coach, field: SortField) {
	switch (field) {
		case "name":
			return <span className="font-medium text-gray-800">{c.name}</span>;
		case "birthDate":
			return c.birthDate ? (
				<span className="text-text-light">{c.birthDate}</span>
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return c.phone ?? <span className="text-text-light">—</span>;
		case "email":
			return c.email ? (
				<span className="text-text-light">{c.email}</span>
			) : (
				<span className="text-text-light">—</span>
			);
		case "specialities":
			return c.specialities.length > 0 ? (
				<div className="flex flex-wrap gap-1">
					{c.specialities.map((s) => (
						<span
							key={s}
							className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
						>
							{s}
						</span>
					))}
				</div>
			) : (
				<span className="text-text-light">—</span>
			);
	}
}
