import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type Coach, fetchCoaches } from "../../api/admin";
import { formatDate } from "../../utils/schoolYear";
import { CreateCoachForm } from "./components/CreateCoachForm";
import { type ColumnDef, DataTable } from "./components/DataTable";
import type { ExportColumn } from "./components/ExportDialog";

type SortField = "name" | "birthDate" | "phone" | "email" | "specialities";
type SortDir = "asc" | "desc";

const COLUMNS: ColumnDef<SortField>[] = [
	{ key: "name", label: "Nome", toggleable: false },
	{ key: "specialities", label: "Modalidades" },
	{ key: "birthDate", label: "Nascimento" },
	{ key: "phone", label: "Contacto" },
	{ key: "email", label: "Email" },
];

const EXPORT_COLUMNS: ExportColumn[] = COLUMNS.map((c) => ({ key: c.key, label: c.label }));

export function AdminCoaches() {
	const navigate = useNavigate();
	const [coaches, setCoaches] = useState<Coach[]>([]);
	const [loading, setLoading] = useState(true);
	const [showCreateForm, setShowCreateForm] = useState(false);

	const [search, setSearch] = useState("");
	const [filterSpeciality, setFilterSpeciality] = useState("");
	const [sortField, setSortField] = useState<SortField>("name");
	const [sortDir, setSortDir] = useState<SortDir>("asc");

	useEffect(() => {
		setLoading(true);
		fetchCoaches()
			.then(setCoaches)
			.catch(() => setCoaches([]))
			.finally(() => setLoading(false));
	}, []);

	function handleSort(field: SortField) {
		if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc");
		else {
			setSortField(field);
			setSortDir("asc");
		}
	}

	const availableSpecialities = useMemo(() => {
		const s = new Set<string>();
		for (const c of coaches) for (const sp of c.specialities) s.add(sp);
		return [...s].sort((a, b) => a.localeCompare(b, "pt"));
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
			const cmp = getSortValue(a, sortField).localeCompare(getSortValue(b, sortField), "pt", {
				numeric: true,
			});
			return sortDir === "asc" ? cmp : -cmp;
		});
	}, [filtered, sortField, sortDir]);

	const exportData = useMemo(
		() =>
			filtered.map((c) => ({
				name: c.name,
				specialities: c.specialities.join(", "),
				birthDate: formatDate(c.birthDate),
				phone: c.phone ?? "",
				email: c.email ?? "",
			})),
		[filtered],
	);

	const hasActiveFilters = !!(search || filterSpeciality);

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

					<DataTable
						columns={COLUMNS}
						rows={sorted}
						renderCell={renderCell}
						sortField={sortField}
						sortDir={sortDir}
						onSort={handleSort}
						onRowClick={(c) => navigate(`/admin/equipa-tecnica/${c.id}`)}
						exportTitle="Equipa Técnica"
						exportColumns={EXPORT_COLUMNS}
						exportData={exportData}
						entityLabel="treinadores"
						onBulkDelete={(ids) => setCoaches((prev) => prev.filter((c) => !ids.has(c.id)))}
					/>
				</div>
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
				<span className="text-text-light">{formatDate(c.birthDate)}</span>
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
