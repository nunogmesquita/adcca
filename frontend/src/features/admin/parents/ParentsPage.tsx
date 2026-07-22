import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchParents, type ParentListItem } from "@/api/admin.ts";
import { RELATIONS } from "@/data/constants.ts";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { CreateParentForm } from "./CreateParentForm";
import { type ColumnDef, DataTable } from "@/components/table/DataTable";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { FilterBar } from "@/components/table/FilterBar";

const relationLabel = (key: string) => RELATIONS.find((r) => r.key === key)?.label ?? key;

type SortField =
	| "name"
	| "email"
	| "phone"
	| "relation"
	| "athleteCount"
	| "athleteNames"
	| "totalMonthlyFee";
type SortDir = "asc" | "desc";

const COLUMNS: ColumnDef<SortField>[] = [
	{ key: "name", label: "Nome", toggleable: false },
	{ key: "email", label: "Email" },
	{ key: "phone", label: "Contacto" },
	{ key: "relation", label: "Parentesco" },
	{ key: "athleteCount", label: "Atletas" },
	{ key: "athleteNames", label: "Nomes dos atletas" },
	{ key: "totalMonthlyFee", label: "Mensalidade" },
];

const EXPORT_COLUMNS: ExportColumn[] = COLUMNS.map((c) => ({ key: c.key, label: c.label }));

export function ParentsPage() {
	const navigate = useNavigate();
	const [parents, setParents] = useState<ParentListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [showCreateForm, setShowCreateForm] = useState(false);

	const [search, setSearch] = useState("");
	const [sortField, setSortField] = useState<SortField>("name");
	const [sortDir, setSortDir] = useState<SortDir>("asc");

	useEffect(() => {
		setLoading(true);
		fetchParents()
			.then(setParents)
			.catch(() => setParents([]))
			.finally(() => setLoading(false));
	}, []);

	function handleSort(field: SortField) {
		if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc");
		else {
			setSortField(field);
			setSortDir("asc");
		}
	}

	const filtered = useMemo(() => {
		return parents.filter((p) => {
			if (search) {
				const q = search.toLowerCase();
				if (
					!p.name.toLowerCase().includes(q) &&
					!p.email.toLowerCase().includes(q) &&
					!p.athleteNames.some((n) => n.toLowerCase().includes(q))
				)
					return false;
			}
			return true;
		});
	}, [parents, search]);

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
			filtered.map((p) => ({
				name: p.name,
				email: p.email,
				phone: p.phone ?? "",
				relation: relationLabel(p.relation),
				athleteCount: String(p.athleteCount),
				athleteNames: p.athleteNames.join(", "),
				totalMonthlyFee: p.totalMonthlyFee != null ? `${p.totalMonthlyFee.toFixed(2)} EUR` : "",
			})),
		[filtered],
	);

	const hasActiveFilters = !!search;

	if (showCreateForm) {
		return (
			<CreateParentForm
				onSave={(created) => {
					setShowCreateForm(false);
					navigate(`/admin/encarregados-educacao/${created.id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	return (
		<AdminListPage
			title="Encarregados de Educação"
			subtitle="Lista de todos os encarregados de educação"
			createLabel="Novo Encarregado de Educação"
			onCreate={() => setShowCreateForm(true)}
		>
			{loading ? (
				<p className="text-sm text-text-light">A carregar...</p>
			) : (
				<>
					<FilterBar
						search={search}
						onSearchChange={setSearch}
						searchPlaceholder="Pesquisar por nome, email ou atleta..."
						hasActiveFilters={hasActiveFilters}
						onClearFilters={() => setSearch("")}
					/>

					<DataTable
						columns={COLUMNS}
						rows={sorted}
						renderCell={(row, key) => renderCell(row, key)}
						sortField={sortField}
						sortDir={sortDir}
						onSort={handleSort}
						onRowClick={(row) => navigate(`/admin/encarregados-educacao/${row.id}`)}
						exportTitle="Encarregados de Educação"
						exportColumns={EXPORT_COLUMNS}
						exportData={exportData}
						entityLabel="encarregado"
						onBulkDelete={() => {}}
					/>
				</>
			)}
		</AdminListPage>
	);
}

// --- Helpers ---

function renderCell(row: ParentListItem, key: SortField): React.ReactNode {
	switch (key) {
		case "name":
			return <span className="font-medium text-gray-800">{row.name}</span>;
		case "email":
			return row.email;
		case "phone":
			return row.phone ?? "—";
		case "relation":
			return relationLabel(row.relation);
		case "athleteCount":
			return row.athleteCount;
		case "athleteNames":
			return row.athleteNames.length > 0 ? (
				<div className="flex flex-col min-w-0">
					{row.athleteNames.map((name) => (
						<span key={name} className="truncate">
							{name}
						</span>
					))}
				</div>
			) : (
				"—"
			);
		case "totalMonthlyFee":
			return row.totalMonthlyFee != null ? (
				<span className="font-medium text-gray-800">{row.totalMonthlyFee.toFixed(2)} EUR</span>
			) : (
				<span className="text-text-light">—</span>
			);
		default:
			return "";
	}
}

function getSortValue(item: ParentListItem, field: SortField): string {
	switch (field) {
		case "name":
			return item.name;
		case "email":
			return item.email;
		case "phone":
			return item.phone ?? "";
		case "relation":
			return item.relation;
		case "athleteCount":
			return String(item.athleteCount).padStart(3, "0");
		case "athleteNames":
			return item.athleteNames.join(", ");
		case "totalMonthlyFee":
			return String(item.totalMonthlyFee ?? 0).padStart(10, "0");
		default:
			return "";
	}
}
