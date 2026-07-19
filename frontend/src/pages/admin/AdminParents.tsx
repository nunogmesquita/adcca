import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	fetchParentById,
	fetchParents,
	type ParentDetail,
	type ParentListItem,
} from "../../api/admin";
import { RELATIONS } from "../../data/constants";
import { formatDate, formatSchoolYear } from "../../utils/schoolYear";
import { type ColumnDef, DataTable } from "./components/DataTable";
import type { ExportColumn } from "./components/ExportDialog";

const relationLabel = (key: string) => RELATIONS.find((r) => r.key === key)?.label ?? key;

type SortField = "name" | "email" | "phone" | "relation" | "athleteCount" | "athleteNames";
type SortDir = "asc" | "desc";

const COLUMNS: ColumnDef<SortField>[] = [
	{ key: "name", label: "Nome", toggleable: false },
	{ key: "email", label: "Email" },
	{ key: "phone", label: "Contacto" },
	{ key: "relation", label: "Parentesco" },
	{ key: "athleteCount", label: "Atletas" },
	{ key: "athleteNames", label: "Nomes dos atletas" },
];

const EXPORT_COLUMNS: ExportColumn[] = COLUMNS.map((c) => ({ key: c.key, label: c.label }));

export function AdminParents() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [parents, setParents] = useState<ParentListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [detail, setDetail] = useState<ParentDetail | null>(null);
	const [detailLoading, setDetailLoading] = useState(false);

	const [search, setSearch] = useState("");
	const [filterRelation, setFilterRelation] = useState("");
	const [sortField, setSortField] = useState<SortField>("name");
	const [sortDir, setSortDir] = useState<SortDir>("asc");

	useEffect(() => {
		setLoading(true);
		fetchParents()
			.then(setParents)
			.catch(() => setParents([]))
			.finally(() => setLoading(false));
	}, []);

	useEffect(() => {
		if (!id) {
			setDetail(null);
			return;
		}
		setDetailLoading(true);
		fetchParentById(id)
			.then(setDetail)
			.catch(() => setDetail(null))
			.finally(() => setDetailLoading(false));
	}, [id]);

	function handleSort(field: SortField) {
		if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc");
		else {
			setSortField(field);
			setSortDir("asc");
		}
	}

	const availableRelations = useMemo(
		() => [...new Set(parents.map((p) => p.relation))].sort(),
		[parents],
	);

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
			if (filterRelation && p.relation !== filterRelation) return false;
			return true;
		});
	}, [parents, search, filterRelation]);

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
			})),
		[filtered],
	);

	const hasActiveFilters = !!(search || filterRelation);

	// Detail view
	if (id && detail) {
		return (
			<div className="max-w-4xl">
				<button
					type="button"
					onClick={() => navigate("/admin/encarregados")}
					className="text-sm text-primary hover:underline cursor-pointer mb-6"
				>
					← Voltar à lista
				</button>

				<h1 className="text-2xl font-semibold text-gray-800 mb-1">{detail.name}</h1>
				<p className="text-sm text-text-light mb-6">{detail.email}</p>

				<div className="space-y-6">
					<div className="rounded-xl border border-border bg-white p-6">
						<h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
							Informações pessoais
						</h2>
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
							<DetailField label="Nome" value={detail.name} />
							<DetailField label="Email" value={detail.email} />
							<DetailField label="Contacto" value={detail.phone ?? "—"} />
							<DetailField label="NIF" value={detail.nif ?? "—"} />
							<DetailField label="CC" value={detail.cc ?? "—"} />
							<DetailField label="Parentesco" value={relationLabel(detail.relation)} />
							<DetailField
								label="Consentimento WhatsApp"
								value={detail.whatsAppConsent ? "Sim" : "Não"}
							/>
							<DetailField
								label="Registado em"
								value={new Date(detail.createdAt).toLocaleDateString("pt-PT")}
							/>
						</div>
					</div>

					<div className="rounded-xl border border-border bg-white p-6">
						<h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
							Atletas ({detail.athletes.length})
						</h2>
						{detail.athletes.length === 0 ? (
							<p className="text-sm text-text-light">Nenhum atleta associado.</p>
						) : (
							<div className="overflow-x-auto">
								<table className="w-full text-sm">
									<thead>
										<tr className="border-b border-border text-left text-xs text-text-light uppercase tracking-wide">
											<th className="pb-2 pr-4">Nome</th>
											<th className="pb-2 pr-4">Nascimento</th>
											<th className="pb-2 pr-4">Género</th>
											<th className="pb-2 pr-4">Ano escolar</th>
											<th className="pb-2">Modalidades</th>
										</tr>
									</thead>
									<tbody>
										{detail.athletes.map((a) => (
											<tr
												key={a.id}
												className="border-b border-border/50 hover:bg-bg-light cursor-pointer"
												onClick={() => navigate(`/admin/atletas/${a.id}`)}
											>
												<td className="py-2 pr-4 font-medium text-gray-800">{a.name}</td>
												<td className="py-2 pr-4">{formatDate(a.birthDate)}</td>
												<td className="py-2 pr-4">{a.gender === "M" ? "Masculino" : "Feminino"}</td>
												<td className="py-2 pr-4">{formatSchoolYear(a.schoolYear)}</td>
												<td className="py-2">{a.activeSports.join(", ") || "—"}</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						)}
					</div>
				</div>
			</div>
		);
	}

	if (id && detailLoading) {
		return <p className="text-sm text-text-light">A carregar...</p>;
	}

	// List view
	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-gray-800">
						Encarregados de Educação
					</h1>
					<p className="mt-1 text-sm text-text-light">Lista de todos os encarregados de educação</p>
				</div>
			</div>

			{loading ? (
				<p className="mt-6 text-sm text-text-light">A carregar...</p>
			) : (
				<div className="mt-6">
					{/* Filters */}
					<div className="mb-4 flex flex-wrap gap-3 items-end">
						<div className="flex-1 min-w-[200px]">
							<input
								type="text"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								placeholder="Pesquisar por nome, email ou atleta..."
								className="form-input w-full"
							/>
						</div>
						<select
							value={filterRelation}
							onChange={(e) => setFilterRelation(e.target.value)}
							className="form-input w-auto"
						>
							<option value="">Parentesco</option>
							{availableRelations.map((r) => (
								<option key={r} value={r}>
									{relationLabel(r)}
								</option>
							))}
						</select>
						{hasActiveFilters && (
							<button
								type="button"
								onClick={() => {
									setSearch("");
									setFilterRelation("");
								}}
								className="text-xs text-primary hover:underline cursor-pointer"
							>
								Limpar filtros
							</button>
						)}
					</div>

					<DataTable
						columns={COLUMNS}
						rows={sorted}
						renderCell={(row, key) => renderCell(row, key)}
						sortField={sortField}
						sortDir={sortDir}
						onSort={handleSort}
						onRowClick={(row) => navigate(`/admin/encarregados/${row.id}`)}
						exportTitle="Encarregados de Educação"
						exportColumns={EXPORT_COLUMNS}
						exportData={exportData}
						entityLabel="encarregado"
						onBulkDelete={() => {}}
					/>
				</div>
			)}
		</div>
	);
}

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
			return row.athleteNames.join(", ") || "—";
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
		default:
			return "";
	}
}

function DetailField({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<p className="text-xs text-text-light">{label}</p>
			<p className="text-sm text-gray-800">{value}</p>
		</div>
	);
}
