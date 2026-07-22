import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type AthleteDetail, type AthleteListItem, fetchAthletes } from "@/api/admin.ts";
import type { ExameMedicoData } from "@/utils/fillExameMedico.ts";
import {
	downloadExameMedicoZip,
	isEligibleForExameMedico,
	printExameMedicoBulk,
} from "@/utils/fillExameMedico.ts";
import type { Modelo2Data } from "@/utils/fillModelo2.ts";
import { downloadModelo2Zip, printModelo2Bulk } from "@/utils/fillModelo2.ts";
import { formatDate, formatSchoolYear } from "@/utils/schoolYear.ts";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { BulkPdfDialog, type BulkPdfEntry, type BulkPdfGroup } from "@/features/admin/shared/BulkPdfDialog";
import { CreateAthleteForm } from "./components/CreateAthleteForm";
import { type ColumnDef, DataTable } from "@/components/table/DataTable";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";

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
	| "siblingCount"
	| "totalMonthlyFee";
type SortDir = "asc" | "desc";

const COLUMNS: ColumnDef<SortField>[] = [
	{ key: "name", label: "Atleta", toggleable: false },
	{ key: "birthDate", label: "Nascimento" },
	{ key: "gender", label: "Género", defaultVisible: false },
	{ key: "schoolYear", label: "Ano escolar" },
	{ key: "phone", label: "Contacto", defaultVisible: false },
	{ key: "isCaldinhasStudent", label: "Aluno CC", defaultVisible: false },
	{ key: "parentName", label: "EE" },
	{ key: "parentEmail", label: "Email EE", defaultVisible: false },
	{ key: "activeSports", label: "Modalidades" },
	{ key: "enrollmentCount", label: "Inscrições" },
	{ key: "siblingCount", label: "Irmãos" },
	{ key: "totalMonthlyFee", label: "Mensalidade" },
];

const EXPORT_COLUMNS: ExportColumn[] = COLUMNS.map((c) => ({ key: c.key, label: c.label }));

export function AthletesPage() {
	const navigate = useNavigate();
	const [athletes, setAthletes] = useState<AthleteListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [showCreateForm, setShowCreateForm] = useState(false);

	const [search, setSearch] = useState("");
	const [filterGender, setFilterGender] = useState("");
	const [filterSchoolYear, setFilterSchoolYear] = useState("");
	const [filterCaldinhas, setFilterCaldinhas] = useState("");
	const [filterSport, setFilterSport] = useState("");
	const [sortField, setSortField] = useState<SortField>("name");
	const [sortDir, setSortDir] = useState<SortDir>("asc");
	const [showModelo2Dialog, setShowModelo2Dialog] = useState(false);
	const [showExameMedicoDialog, setShowExameMedicoDialog] = useState(false);

	useEffect(() => {
		setLoading(true);
		fetchAthletes()
			.then(setAthletes)
			.catch(() => setAthletes([]))
			.finally(() => setLoading(false));
	}, []);

	function handleSort(field: SortField) {
		if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc");
		else {
			setSortField(field);
			setSortDir("asc");
		}
	}

	const availableSchoolYears = useMemo(() => {
		const years = new Set<string>();
		for (const a of athletes) if (a.schoolYear) years.add(a.schoolYear);
		return [...years].sort((a, b) => a.localeCompare(b, "pt"));
	}, [athletes]);

	const availableSports = useMemo(() => {
		const sports = new Set<string>();
		for (const a of athletes) for (const s of a.activeSports) sports.add(s);
		return [...sports].sort((a, b) => a.localeCompare(b, "pt"));
	}, [athletes]);

	const filtered = useMemo(() => {
		return athletes.filter((a) => {
			if (search) {
				const q = search.toLowerCase();
				if (
					!a.name.toLowerCase().includes(q) &&
					!a.parentName.toLowerCase().includes(q) &&
					!a.parentEmail.toLowerCase().includes(q)
				)
					return false;
			}
			if (filterGender && a.gender !== filterGender) return false;
			if (filterSchoolYear && a.schoolYear !== filterSchoolYear) return false;
			if (filterCaldinhas === "yes" && !a.isCaldinhasStudent) return false;
			if (filterCaldinhas === "no" && a.isCaldinhasStudent) return false;
			if (filterSport && !a.activeSports.includes(filterSport)) return false;
			return true;
		});
	}, [athletes, search, filterGender, filterSchoolYear, filterCaldinhas, filterSport]);

	const futsalAthletes = useMemo(
		() => filtered.filter((a) => a.activeSports.includes("Futsal")),
		[filtered],
	);

	const athletesForExameMedico = useMemo(
		() => filtered.filter((a) => isEligibleForExameMedico(a.birthDate)),
		[filtered],
	);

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
			filtered.map((a) => ({
				name: a.name,
				birthDate: formatDate(a.birthDate),
				gender: a.gender === "M" ? "Masculino" : "Feminino",
				schoolYear: formatSchoolYear(a.schoolYear),
				phone: a.phone ?? "",
				isCaldinhasStudent: a.isCaldinhasStudent ? "Sim" : "Não",
				parentName: a.parentName,
				parentEmail: a.parentEmail,
				activeSports: a.activeSports.join(", "),
				enrollmentCount: String(a.enrollmentCount),
				siblingCount: String(a.siblingCount),
				totalMonthlyFee: a.totalMonthlyFee != null ? `${a.totalMonthlyFee.toFixed(2)} EUR` : "",
			})),
		[filtered],
	);

	const hasActiveFilters = !!(
		search ||
		filterGender ||
		filterSchoolYear ||
		filterCaldinhas ||
		filterSport
	);

	function clearFilters() {
		setSearch("");
		setFilterGender("");
		setFilterSchoolYear("");
		setFilterCaldinhas("");
		setFilterSport("");
	}

	const modelo2Groups: BulkPdfGroup[] = useMemo(() => {
		const sortedForGroups = [...futsalAthletes].sort(byLevel);
		const map = new Map<string, string[]>();
		for (const a of sortedForGroups) {
			const key = a.futsalLevel ?? "";
			if (!map.has(key)) map.set(key, []);
			map.get(key)?.push(a.id);
		}
		return [...map.entries()].map(([key, ids]) => ({
			key,
			label: `${formatLevel(key) || "Sem escalão"} (${ids.length})`,
			athleteIds: ids,
			zipName: `modelo2_${(formatLevel(key) || "escalao").toLowerCase()}.zip`,
		}));
	}, [futsalAthletes]);

	if (showCreateForm) {
		return (
			<CreateAthleteForm
				onSave={(id) => {
					setShowCreateForm(false);
					navigate(`/admin/atletas/${id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	const modelo2Action =
		futsalAthletes.length > 0 ? (
			<button
				type="button"
				onClick={() => setShowModelo2Dialog(true)}
				className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-semibold text-text hover:bg-bg-light cursor-pointer"
			>
				Modelo 2 Futsal ({futsalAthletes.length})
			</button>
		) : undefined;

	// --- Modelo 2 entry builder + level groups ---
	const buildModelo2Entry = (
		listItem: AthleteListItem,
		full: AthleteDetail,
	): BulkPdfEntry<Modelo2Data> => ({
		filename: `modelo2_${full.name.replace(/\s+/g, "_")}.pdf`,
		data: {
			athleteName: full.name,
			birthDate: full.birthDate,
			gender: full.gender,
			nif: full.nif,
			cc: full.cc,
			niss: full.niss,
			healthNumber: full.healthNumber,
			address: full.address,
			zipCode: full.zipCode,
			city: full.city,
			phone: full.phone,
			parentName: full.parent.name,
			parentPhone: full.parent.phone,
			parentEmail: full.parent.email,
			parentRelation: full.parent.relation,
			parentCc: full.parent.cc,
			parentCcValidity: full.parent.ccValidity,
			level: formatLevel(listItem.futsalLevel),
		},
	});

	// --- Exame Médico entry builder ---
	const buildExameMedicoEntry = (
		_listItem: AthleteListItem,
		full: AthleteDetail,
	): BulkPdfEntry<ExameMedicoData> => ({
		filename: `exame_medico_${full.name.replace(/\s+/g, "_")}.pdf`,
		data: {
			athleteName: full.name,
			birthDate: full.birthDate,
			cc: full.cc,
			address: full.address,
			zipCode: full.zipCode,
			city: full.city,
			phone: full.phone,
			parentPhone: full.parent.phone,
		},
	});

	const exameMedicoAction =
		athletesForExameMedico.length > 0 ? (
			<button
				type="button"
				onClick={() => setShowExameMedicoDialog(true)}
				className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-semibold text-text hover:bg-bg-light cursor-pointer"
			>
				Exame Médico ({athletesForExameMedico.length})
			</button>
		) : undefined;

	const actionsNode =
		modelo2Action || exameMedicoAction ? (
			<>
				{modelo2Action}
				{exameMedicoAction}
			</>
		) : undefined;

	function handleBulkDelete(ids: Set<string>) {
		setAthletes((prev) => prev.filter((a) => !ids.has(a.id)));
	}

	function renderContent() {
		if (loading) {
			return <p className="text-sm text-text-light">A carregar...</p>;
		}
		if (athletes.length === 0) {
			return <p className="text-sm text-text-light">Nenhum atleta registado.</p>;
		}
		return (
			<>
				<FilterBar
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder="Nome do atleta ou EE..."
					hasActiveFilters={hasActiveFilters}
					onClearFilters={clearFilters}
				>
					<FilterSelect
						label="Modalidade"
						value={filterSport}
						onChange={setFilterSport}
						options={availableSports.map((s) => ({ value: s, label: s }))}
						placeholder="Todas"
					/>
					<FilterSelect
						label="Género"
						value={filterGender}
						onChange={setFilterGender}
						options={[
							{ value: "M", label: "Masculino" },
							{ value: "F", label: "Feminino" },
						]}
						placeholder="Todos"
						id="filter-gender"
					/>
					<FilterSelect
						label="Ano escolar"
						value={filterSchoolYear}
						onChange={setFilterSchoolYear}
						options={availableSchoolYears.map((sy) => ({
							value: sy,
							label: formatSchoolYear(sy),
						}))}
						placeholder="Todos"
					/>
					<FilterSelect
						label="Aluno CC"
						value={filterCaldinhas}
						onChange={setFilterCaldinhas}
						options={[
							{ value: "yes", label: "Sim" },
							{ value: "no", label: "Não" },
						]}
						placeholder="Todos"
					/>
				</FilterBar>

				{hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{filtered.length} de {athletes.length} atletas
					</p>
				)}

				<DataTable
					columns={COLUMNS}
					rows={sorted}
					renderCell={renderCell}
					sortField={sortField}
					sortDir={sortDir}
					onSort={handleSort}
					onRowClick={(a) => navigate(`/admin/atletas/${a.id}`)}
					exportTitle="Atletas"
					exportColumns={EXPORT_COLUMNS}
					exportData={exportData}
					entityLabel="atletas"
					onBulkDelete={handleBulkDelete}
				/>
			</>
		);
	}

	return (
		<AdminListPage
			title="Atletas"
			subtitle="Lista de todos os atletas registados"
			createLabel="Novo atleta"
			onCreate={() => setShowCreateForm(true)}
			actions={actionsNode}
		>
			{renderContent()}
			{showModelo2Dialog && (
				<BulkPdfDialog<Modelo2Data>
					title="Modelo 2 — Atletas Futsal"
					subtitle="Selecione os atletas e gere por escalão ou em conjunto."
					athletes={futsalAthletes}
					onBuildEntry={buildModelo2Entry}
					onPrint={(entries) => printModelo2Bulk(entries.map((e) => e.data))}
					onDownload={(entries, zipName) => downloadModelo2Zip(entries, zipName)}
					defaultZipName="modelo2_futsal.zip"
					groups={modelo2Groups}
					onClose={() => setShowModelo2Dialog(false)}
				/>
			)}
			{showExameMedicoDialog && (
				<BulkPdfDialog<ExameMedicoData>
					title="Exame Médico — Atletas"
					subtitle="Selecione os atletas (≥ 6 anos) e gere os Exames Médicos."
					athletes={athletesForExameMedico}
					onBuildEntry={buildExameMedicoEntry}
					onPrint={(entries) => printExameMedicoBulk(entries.map((e) => e.data))}
					onDownload={(entries, zipName) => downloadExameMedicoZip(entries, zipName)}
					defaultZipName="exame_medico.zip"
					onClose={() => setShowExameMedicoDialog(false)}
				/>
			)}
		</AdminListPage>
	);
}

// --- Helpers ---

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
		case "totalMonthlyFee":
			return String(a.totalMonthlyFee ?? 0).padStart(10, "0");
	}
}

function SportBadges({ sports }: Readonly<{ sports: string[] }>) {
	return (
		<div className="flex flex-wrap gap-1">
			{sports.map((sport) => (
				<span
					key={sport}
					className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
				>
					{sport}
				</span>
			))}
		</div>
	);
}

function renderCell(a: AthleteListItem, field: SortField) {
	switch (field) {
		case "name":
			return <span className="font-medium text-gray-800">{a.name}</span>;
		case "birthDate":
			return <span className="text-text-light">{formatDate(a.birthDate)}</span>;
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
				<SportBadges sports={a.activeSports} />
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
		case "totalMonthlyFee":
			return a.totalMonthlyFee != null ? (
				<span className="font-medium text-gray-800">{a.totalMonthlyFee.toFixed(2)} EUR</span>
			) : (
				<span className="text-text-light">—</span>
			);
	}
}

// --- Bulk Modelo 2 helpers ---

const LEVEL_ORDER = [
	"Petizes",
	"Traquinas",
	"Benjamins",
	"Infantis",
	"Iniciados",
	"Juvenis",
	"Juniores",
];

function formatLevel(key: string | null | undefined) {
	return key ?? "";
}
function byLevel(a: AthleteListItem, b: AthleteListItem) {
	return (
		LEVEL_ORDER.indexOf(a.futsalLevel ?? "") - LEVEL_ORDER.indexOf(b.futsalLevel ?? "") ||
		a.name.localeCompare(b.name, "pt")
	);
}
