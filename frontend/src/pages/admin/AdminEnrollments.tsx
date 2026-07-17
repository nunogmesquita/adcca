import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	activateSeason,
	type EnrollmentSubmissionAdmin,
	fetchAdminEnrollments,
	fetchSeasons,
	type Season,
} from "../../api/admin";
import { formatDate, formatSchoolYear } from "../../utils/schoolYear";
import { CreateSeasonDialog } from "./components/CreateSeasonDialog";
import { type ColumnDef, DataTable } from "./components/DataTable";
import { EnrollmentForm } from "./components/EnrollmentForm";
import type { ExportColumn } from "./components/ExportDialog";
import { SeasonSelector } from "./components/SeasonSelector";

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

const COLUMNS: ColumnDef<SortField>[] = [
	{ key: "athleteName", label: "Atleta", toggleable: false },
	{ key: "birthDate", label: "Nascimento" },
	{ key: "gender", label: "Género", defaultVisible: false },
	{ key: "schoolYear", label: "Ano escolar" },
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
	{ key: "parentName", label: "EE" },
	{ key: "parentEmail", label: "Email" },
	{ key: "selections", label: "Atividades" },
	{ key: "hasSibling", label: "Irmão Inscrito", defaultVisible: false },
	{ key: "isCoachChild", label: "Filho treinador", defaultVisible: false },
	{ key: "createdAt", label: "Data inscrição" },
];

const EXPORT_COLUMNS: ExportColumn[] = COLUMNS.map((c) => ({ key: c.key, label: c.label }));

export function AdminEnrollments() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState<string>("");
	const [enrollments, setEnrollments] = useState<EnrollmentSubmissionAdmin[]>([]);
	const [loading, setLoading] = useState(true);

	const [editingEnrollment, setEditingEnrollment] = useState<EnrollmentSubmissionAdmin | null>(
		null,
	);
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showCreateSeason, setShowCreateSeason] = useState(false);

	const [search, setSearch] = useState("");
	const [filterSport, setFilterSport] = useState("");
	const [filterGender, setFilterGender] = useState("");
	const [filterSchoolYear, setFilterSchoolYear] = useState("");
	const [filterSibling, setFilterSibling] = useState("");
	const [filterCoachChild, setFilterCoachChild] = useState("");
	const [sortField, setSortField] = useState<SortField>("createdAt");
	const [sortDir, setSortDir] = useState<SortDir>("desc");

	useEffect(() => {
		fetchSeasons().then((data) => {
			setSeasons(data);
			const active = data.find((s) => s.active);
			if (active) setSelectedSeason(active.name);
		});
	}, []);

	useEffect(() => {
		if (!selectedSeason) return;
		setLoading(true);
		fetchAdminEnrollments(selectedSeason)
			.then((data) => {
				setEnrollments(data);
				// If URL has an ID, open that enrollment for editing
				if (id) {
					const match = data.find((e) => e.id === id);
					if (match) setEditingEnrollment(match);
				}
			})
			.catch(() => setEnrollments([]))
			.finally(() => setLoading(false));
	}, [selectedSeason, id]);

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
		if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc");
		else {
			setSortField(field);
			setSortDir("asc");
		}
	}

	const availableSports = useMemo(() => {
		const sports = new Set<string>();
		for (const e of enrollments) for (const s of e.selections) sports.add(s.sport);
		return [...sports].sort((a, b) => a.localeCompare(b, "pt"));
	}, [enrollments]);

	const availableSchoolYears = useMemo(() => {
		const years = new Set<string>();
		for (const e of enrollments) if (e.athlete.schoolYear) years.add(e.athlete.schoolYear);
		return [...years].sort((a, b) => a.localeCompare(b, "pt"));
	}, [enrollments]);

	const filtered = useMemo(() => {
		const q = search.toLowerCase().trim();
		return enrollments.filter((e) => {
			if (q && !e.athlete.name.toLowerCase().includes(q) && !e.parentName.toLowerCase().includes(q))
				return false;
			if (filterSport && !e.selections.some((s) => s.sport === filterSport)) return false;
			if (filterGender && e.athlete.gender !== filterGender) return false;
			if (filterSchoolYear && e.athlete.schoolYear !== filterSchoolYear) return false;
			if (filterSibling === "yes" && !e.hasSibling) return false;
			if (filterSibling === "no" && e.hasSibling) return false;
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
			const cmp = getSortValue(a, sortField).localeCompare(getSortValue(b, sortField), "pt", {
				numeric: true,
			});
			return sortDir === "asc" ? cmp : -cmp;
		});
	}, [filtered, sortField, sortDir]);

	const exportData = useMemo(
		() =>
			filtered.map((e) => ({
				athleteName: e.athlete.name,
				birthDate: formatDate(e.athlete.birthDate),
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
				selections: e.selections.map((s) => s.sport).join(", "),
				hasSibling: e.hasSibling ? "Sim" : "Não",
				isCoachChild: e.isCoachChild ? "Sim" : "Não",
				createdAt: formatDate(e.createdAt),
			})),
		[filtered],
	);

	const hasActiveFilters = !!(
		search ||
		filterSport ||
		filterGender ||
		filterSchoolYear ||
		filterSibling ||
		filterCoachChild
	);

	if (showCreateForm || editingEnrollment) {
		return (
			<EnrollmentForm
				season={selectedSeason}
				enrollment={editingEnrollment}
				onSave={() => {
					setShowCreateForm(false);
					setEditingEnrollment(null);
					refreshEnrollments();
					navigate("/admin/inscricoes");
				}}
				onCancel={() => {
					setShowCreateForm(false);
					setEditingEnrollment(null);
					navigate("/admin/inscricoes");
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
				<button
					type="button"
					onClick={() => setShowCreateForm(true)}
					className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
				>
					+ Criar inscrição
				</button>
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

					{hasActiveFilters && (
						<p className="mb-2 text-xs text-text-light">
							{filtered.length} de {enrollments.length} inscrições
						</p>
					)}

					<DataTable
						columns={COLUMNS}
						rows={sorted}
						renderCell={renderCell}
						sortField={sortField}
						sortDir={sortDir}
						onSort={handleSort}
						onRowClick={(e) => navigate(`/admin/inscricoes/${e.id}`)}
						exportTitle={`Inscrições - ${selectedSeason}`}
						exportColumns={EXPORT_COLUMNS}
						exportData={exportData}
						entityLabel="inscrições"
						onBulkDelete={(ids) => setEnrollments((prev) => prev.filter((e) => !ids.has(e.id)))}
					/>
				</div>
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
		</div>
	);
}

function getSortValue(e: EnrollmentSubmissionAdmin, field: SortField): string {
	switch (field) {
		case "athleteName":
			return e.athlete.name;
		case "birthDate":
			return formatDate(e.athlete.birthDate);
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
			return e.selections.map((s) => s.sport).join(", ");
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
			return <span className="text-text-light">{formatDate(e.athlete.birthDate)}</span>;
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
							{s.sport}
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
			return <span className="text-text-light">{formatDate(e.createdAt)}</span>;
	}
}
