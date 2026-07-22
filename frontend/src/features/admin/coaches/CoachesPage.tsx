import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type Coach, fetchCoaches } from "@/api/admin.ts";
import { formatDate } from "@/utils/schoolYear.ts";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { CreateCoachForm } from "./CreateCoachForm";
import { type ColumnDef, DataTable } from "@/components/table/DataTable";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";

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

export function CoachesPage() {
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

	function handleBulkDelete(ids: Set<string>) {
		setCoaches((prev) => prev.filter((c) => !ids.has(c.id)));
	}

	function renderContent() {
		if (loading) {
			return <p className="text-sm text-text-light">A carregar...</p>;
		}
		if (coaches.length === 0) {
			return <p className="text-sm text-text-light">Nenhum treinador registado.</p>;
		}
		return (
			<>
				<FilterBar
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder="Nome ou email..."
					hasActiveFilters={hasActiveFilters}
					onClearFilters={() => {
						setSearch("");
						setFilterSpeciality("");
					}}
				>
					<FilterSelect
						label="Modalidade"
						value={filterSpeciality}
						onChange={setFilterSpeciality}
						options={availableSpecialities.map((s) => ({ value: s, label: s }))}
						placeholder="Todas"
						id="filter-speciality"
					/>
				</FilterBar>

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
					onBulkDelete={handleBulkDelete}
				/>
			</>
		);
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
		<AdminListPage
			title="Equipa Técnica"
			subtitle="Lista de todos os treinadores registados"
			createLabel="Novo treinador"
			onCreate={() => setShowCreateForm(true)}
		>
			{renderContent()}
		</AdminListPage>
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

function SpecialityBadges({ items }: Readonly<{ items: string[] }>) {
	return (
		<div className="flex flex-wrap gap-1">
			{items.map((s) => (
				<span
					key={s}
					className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
				>
					{s}
				</span>
			))}
		</div>
	);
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
				<SpecialityBadges items={c.specialities} />
			) : (
				<span className="text-text-light">—</span>
			);
	}
}
