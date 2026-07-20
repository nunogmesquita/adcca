import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type AthleteListItem, fetchAthleteById, fetchAthletes } from "../../api/admin";
import { downloadModelo2Zip, printModelo2Bulk } from "../../utils/fillModelo2";
import { formatDate, formatSchoolYear } from "../../utils/schoolYear";
import { CreateAthleteForm } from "./components/CreateAthleteForm";
import { type ColumnDef, DataTable } from "./components/DataTable";
import type { ExportColumn } from "./components/ExportDialog";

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

export function AdminAthletes() {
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

	// Futsal-eligible athletes from the current filtered view
	const futsalAthletes = useMemo(
		() => filtered.filter((a) => a.activeSports.includes("Futsal")),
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

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-gray-800">Atletas</h1>
					<p className="mt-1 text-sm text-text-light">Lista de todos os atletas registados</p>
				</div>
				<div className="flex gap-2">
					{futsalAthletes.length > 0 && (
						<button
							type="button"
							onClick={() => setShowModelo2Dialog(true)}
							className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-text hover:bg-bg-light cursor-pointer"
						>
							Modelo 2 Futsal ({futsalAthletes.length})
						</button>
					)}
					<button
						type="button"
						onClick={() => setShowCreateForm(true)}
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
					>
						+ Novo atleta
					</button>
				</div>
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
						onBulkDelete={(ids) => setAthletes((prev) => prev.filter((a) => !ids.has(a.id)))}
					/>
				</div>
			)}
			{showModelo2Dialog && (
				<BulkModelo2Dialog athletes={futsalAthletes} onClose={() => setShowModelo2Dialog(false)} />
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
		case "totalMonthlyFee":
			return String(a.totalMonthlyFee ?? 0).padStart(10, "0");
	}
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
		case "totalMonthlyFee":
			return a.totalMonthlyFee != null ? (
				<span className="font-medium text-gray-800">{a.totalMonthlyFee.toFixed(2)} EUR</span>
			) : (
				<span className="text-text-light">—</span>
			);
	}
}

// --- Bulk Modelo 2 dialog ---

const LEVEL_ORDER = [
	"PETIZES",
	"TRAQUINAS",
	"BENJAMINS",
	"INFANTIS",
	"INICIADOS",
	"JUVENIS",
	"JUNIORES",
];
const LEVEL_DISPLAY: Record<string, string> = {
	PETIZES: "Petizes",
	TRAQUINAS: "Traquinas",
	BENJAMINS: "Benjamins",
	INFANTIS: "Infantis",
	INICIADOS: "Iniciados",
	JUVENIS: "Juvenis",
	JUNIORES: "Juniores",
};
function formatLevel(key: string | null | undefined) {
	return key ? (LEVEL_DISPLAY[key] ?? key) : "";
}
function byLevel(a: AthleteListItem, b: AthleteListItem) {
	return (
		LEVEL_ORDER.indexOf(a.futsalLevel ?? "") - LEVEL_ORDER.indexOf(b.futsalLevel ?? "") ||
		a.name.localeCompare(b.name, "pt")
	);
}

function BulkModelo2Dialog({
	athletes,
	onClose,
}: {
	athletes: AthleteListItem[];
	onClose: () => void;
}) {
	const [selected, setSelected] = useState<Set<string>>(new Set(athletes.map((a) => a.id)));
	const [loading, setLoading] = useState(false);
	const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

	const sorted = useMemo(() => [...athletes].sort(byLevel), [athletes]);
	const byLevelGroup = useMemo(() => {
		const map = new Map<string, AthleteListItem[]>();
		for (const a of sorted) {
			const key = a.futsalLevel ?? "";
			if (!map.has(key)) map.set(key, []);
			map.get(key)?.push(a);
		}
		return map;
	}, [sorted]);

	const toggle = (id: string) =>
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});

	const toggleLevel = (ids: string[]) =>
		setSelected((prev) => {
			const next = new Set(prev);
			const allChecked = ids.every((id) => next.has(id));
			for (const id of ids) allChecked ? next.delete(id) : next.add(id);
			return next;
		});

	const toggleAll = () =>
		setSelected(selected.size === athletes.length ? new Set() : new Set(athletes.map((a) => a.id)));

	const fetchEntries = async (ids: string[], onProgress?: (n: number) => void) => {
		const chosen = sorted.filter((a) => ids.includes(a.id));
		const entries = [];
		let i = 0;
		for (const a of chosen) {
			const full = await fetchAthleteById(a.id);
			entries.push({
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
					level: formatLevel(a.futsalLevel),
				},
			});
			onProgress?.(++i);
		}
		return entries;
	};

	const run = async (
		ids: string[],
		action: (entries: Awaited<ReturnType<typeof fetchEntries>>) => Promise<void>,
	) => {
		if (ids.length === 0) return;
		setLoading(true);
		setProgress({ done: 0, total: ids.length });
		try {
			const entries = await fetchEntries(ids, (done) => setProgress({ done, total: ids.length }));
			await action(entries);
			onClose();
		} finally {
			setLoading(false);
			setProgress(null);
		}
	};

	const handlePrint = (ids: string[]) =>
		run(ids, (entries) => printModelo2Bulk(entries.map((e) => e.data)));

	const handleDownload = (ids: string[], zipName: string) =>
		run(ids, (entries) => downloadModelo2Zip(entries, zipName));

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">
					Modelo 2 — Atletas Futsal
				</h3>
				<p className="mt-1 text-sm text-text-light">
					Selecione os atletas e gere por escalão ou em conjunto.
				</p>

				{/* Global select-all + actions */}
				<div className="mt-4 flex items-center justify-between">
					<label className="flex items-center gap-2 text-xs font-semibold text-text-light cursor-pointer">
						<input
							type="checkbox"
							checked={selected.size === athletes.length}
							onChange={toggleAll}
							className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
						/>
						Selecionar todos ({athletes.length})
					</label>
					<div className="flex gap-1.5">
						<button
							type="button"
							disabled={loading || selected.size === 0}
							onClick={() => handlePrint([...selected])}
							className="rounded border border-border px-2.5 py-1 text-xs font-semibold text-text hover:bg-bg-light disabled:opacity-40 cursor-pointer"
						>
							Imprimir seleção
						</button>
						<button
							type="button"
							disabled={loading || selected.size === 0}
							onClick={() => handleDownload([...selected], "modelo2_futsal.zip")}
							className="rounded border border-primary bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-40 cursor-pointer"
						>
							{selected.size > 1 ? "ZIP seleção" : "PDF seleção"}
						</button>
					</div>
				</div>

				{/* Per-level groups */}
				<div className="mt-3 max-h-96 overflow-y-auto space-y-3 border-t border-border pt-3">
					{[...byLevelGroup.entries()].map(([levelKey, group]) => {
						const groupIds = group.map((a) => a.id);
						const allChecked = groupIds.every((id) => selected.has(id));
						const someChecked = groupIds.some((id) => selected.has(id));
						return (
							<div key={levelKey}>
								{/* Level header */}
								<div className="flex items-center justify-between mb-1">
									<label className="flex items-center gap-2 text-xs font-semibold text-text-light cursor-pointer">
										<input
											type="checkbox"
											checked={allChecked}
											ref={(el) => {
												if (el) el.indeterminate = someChecked && !allChecked;
											}}
											onChange={() => toggleLevel(groupIds)}
											className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
										/>
										{formatLevel(levelKey) || "Sem escalão"} ({group.length})
									</label>
									<div className="flex gap-1">
										<button
											type="button"
											disabled={loading}
											onClick={() => handlePrint(groupIds)}
											className="rounded px-2 py-0.5 text-[11px] font-medium text-text-light border border-border hover:bg-bg-light disabled:opacity-40 cursor-pointer"
										>
											Imprimir
										</button>
										<button
											type="button"
											disabled={loading}
											onClick={() =>
												handleDownload(
													groupIds,
													`modelo2_${(formatLevel(levelKey) || "escalao").toLowerCase()}.zip`,
												)
											}
											className="rounded px-2 py-0.5 text-[11px] font-medium text-primary border border-primary/40 hover:bg-primary/5 disabled:opacity-40 cursor-pointer"
										>
											ZIP
										</button>
									</div>
								</div>
								{/* Athletes in this level */}
								<div className="space-y-0.5">
									{group.map((a) => (
										<label
											key={a.id}
											className="flex items-center gap-2 rounded px-2 py-1 text-sm text-gray-800 hover:bg-bg-light cursor-pointer"
										>
											<input
												type="checkbox"
												checked={selected.has(a.id)}
												onChange={() => toggle(a.id)}
												className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
											/>
											<span className="flex-1 truncate">{a.name}</span>
										</label>
									))}
								</div>
							</div>
						);
					})}
				</div>

				{progress && (
					<p className="mt-3 text-xs text-text-light">
						A processar {progress.done} / {progress.total}...
					</p>
				)}

				<div className="mt-4 flex justify-end">
					<button
						type="button"
						onClick={onClose}
						disabled={loading}
						className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light disabled:opacity-50 cursor-pointer"
					>
						Fechar
					</button>
				</div>
			</div>
		</div>
	);
}
