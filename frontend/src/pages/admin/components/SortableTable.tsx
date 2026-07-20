import { useMemo, useState } from "react";
import type { AdminActivity } from "../../../api/admin";
import { SPORTS } from "../../../data/constants";
import { type ColumnDef, DataTable } from "./DataTable";
import type { ExportColumn } from "./ExportDialog";

const sportLabel = (key: string) => SPORTS.find((s) => s.key === key)?.label ?? key;

type SortField =
	| "sport"
	| "level"
	| "coach"
	| "price"
	| "programKey"
	| "location"
	| "schedule"
	| "enrolledAthleteCount";
type SortDir = "asc" | "desc";

const COLUMNS: ColumnDef<SortField>[] = [
	{ key: "sport", label: "Modalidade", toggleable: false },
	{ key: "level", label: "Escalão" },
	{ key: "schedule", label: "Horário" },
	{ key: "coach", label: "Treinador" },
	{ key: "price", label: "Preço" },
	{ key: "programKey", label: "Programa" },
	{ key: "location", label: "Local" },
	{ key: "enrolledAthleteCount", label: "Atletas" },
];

const EXPORT_COLUMNS: ExportColumn[] = COLUMNS.map((c) => ({ key: c.key, label: c.label }));

interface SortableTableProps {
	activities: AdminActivity[];
	season: string;
	onEdit: (a: AdminActivity) => void;
}

export function SortableTable({ activities, season, onEdit }: SortableTableProps) {
	const [sortField, setSortField] = useState<SortField>("sport");
	const [sortDir, setSortDir] = useState<SortDir>("asc");
	const [search, setSearch] = useState("");
	const [filterSport, setFilterSport] = useState("");
	const [filterCoach, setFilterCoach] = useState("");
	const [filterProgram, setFilterProgram] = useState("");
	const [filterLocation, setFilterLocation] = useState("");

	function handleSort(field: SortField) {
		if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc");
		else {
			setSortField(field);
			setSortDir("asc");
		}
	}

	const availableSports = useMemo(
		() => [...new Set(activities.map((a) => a.sport))].sort((a, b) => a.localeCompare(b, "pt")),
		[activities],
	);
	const availableCoaches = useMemo(() => {
		const s = new Set<string>();
		for (const a of activities) s.add(a.coach ?? "");
		return [...s].sort((a, b) => a.localeCompare(b, "pt"));
	}, [activities]);
	const availablePrograms = useMemo(
		() => [...new Set(activities.map((a) => a.programKey))].sort(),
		[activities],
	);
	const availableLocations = useMemo(
		() => [...new Set(activities.map((a) => a.location))].sort((a, b) => a.localeCompare(b, "pt")),
		[activities],
	);

	const filtered = useMemo(() => {
		const q = search.toLowerCase().trim();
		return activities.filter((a) => {
			if (q && !a.sport.toLowerCase().includes(q) && !a.level.toLowerCase().includes(q))
				return false;
			if (filterSport && a.sport !== filterSport) return false;
			if (filterCoach === "__none__" && a.coach !== null) return false;
			if (filterCoach && filterCoach !== "__none__" && a.coach !== filterCoach) return false;
			if (filterProgram && a.programKey !== filterProgram) return false;
			if (filterLocation && a.location !== filterLocation) return false;
			return true;
		});
	}, [activities, search, filterSport, filterCoach, filterProgram, filterLocation]);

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
				sport: a.sport,
				level: a.level,
				schedule: a.schedule.map((s) => `${s.weekday} ${s.startTime}-${s.endTime}`).join(", "),
				coach: a.coach ?? "A definir",
				price: `${a.price} EUR`,
				programKey: a.programKey,
				location: a.location,
				enrolledAthleteCount: String(a.enrolledAthleteCount),
			})),
		[filtered],
	);

	const hasActiveFilters = !!(
		search ||
		filterSport ||
		filterCoach ||
		filterProgram ||
		filterLocation
	);

	return (
		<div>
			{/* Search & Filters */}
			<div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-white p-3">
				<div className="flex-1 min-w-[180px]">
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="activity-search"
					>
						Pesquisar
					</label>
					<input
						id="activity-search"
						type="text"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Modalidade ou escalão..."
						className="w-full rounded border border-border bg-white px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
					/>
				</div>
				<div>
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="filter-act-sport"
					>
						Modalidade
					</label>
					<select
						id="filter-act-sport"
						value={filterSport}
						onChange={(e) => setFilterSport(e.target.value)}
						className="rounded border border-border bg-white px-2 py-1.5 text-sm"
					>
						<option value="">Todas</option>
						{availableSports.map((s) => (
							<option key={s} value={s}>
								{sportLabel(s)}
							</option>
						))}
					</select>
				</div>
				<div>
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="filter-act-coach"
					>
						Treinador
					</label>
					<select
						id="filter-act-coach"
						value={filterCoach}
						onChange={(e) => setFilterCoach(e.target.value)}
						className="rounded border border-border bg-white px-2 py-1.5 text-sm"
					>
						<option value="">Todos</option>
						<option value="__none__">Sem treinador</option>
						{availableCoaches
							.filter((c) => c !== "")
							.map((c) => (
								<option key={c} value={c}>
									{c}
								</option>
							))}
					</select>
				</div>
				<div>
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="filter-act-program"
					>
						Programa
					</label>
					<select
						id="filter-act-program"
						value={filterProgram}
						onChange={(e) => setFilterProgram(e.target.value)}
						className="rounded border border-border bg-white px-2 py-1.5 text-sm"
					>
						<option value="">Todos</option>
						{availablePrograms.map((p) => (
							<option key={p} value={p}>
								{p}
							</option>
						))}
					</select>
				</div>
				<div>
					<label
						className="mb-1 block text-xs font-medium text-text-light"
						htmlFor="filter-act-location"
					>
						Local
					</label>
					<select
						id="filter-act-location"
						value={filterLocation}
						onChange={(e) => setFilterLocation(e.target.value)}
						className="rounded border border-border bg-white px-2 py-1.5 text-sm"
					>
						<option value="">Todos</option>
						{availableLocations.map((l) => (
							<option key={l} value={l}>
								{l}
							</option>
						))}
					</select>
				</div>
				{hasActiveFilters && (
					<button
						type="button"
						onClick={() => {
							setSearch("");
							setFilterSport("");
							setFilterCoach("");
							setFilterProgram("");
							setFilterLocation("");
						}}
						className="rounded border border-border px-2 py-1.5 text-xs font-medium text-text-light hover:bg-bg-light cursor-pointer"
					>
						Limpar
					</button>
				)}
			</div>

			{hasActiveFilters && (
				<p className="mb-2 text-xs text-text-light">
					{filtered.length} de {activities.length} atividades
				</p>
			)}

			<DataTable
				columns={COLUMNS}
				rows={sorted}
				renderCell={renderCell}
				sortField={sortField}
				sortDir={sortDir}
				onSort={handleSort}
				onRowClick={onEdit}
				exportTitle={`Atividades - ${season}`}
				exportColumns={EXPORT_COLUMNS}
				exportData={exportData}
				entityLabel="atividades"
				onBulkDelete={() => {}}
			/>
		</div>
	);
}

function getSortValue(a: AdminActivity, field: SortField): string {
	switch (field) {
		case "sport":
			return a.sport;
		case "level":
			return a.level;
		case "coach":
			return a.coach ?? "";
		case "price":
			return String(a.price);
		case "programKey":
			return a.programKey;
		case "location":
			return a.location;
		case "schedule":
			return a.schedule.map((s) => `${s.weekday} ${s.startTime}`).join(", ");
		case "enrolledAthleteCount":
			return String(a.enrolledAthleteCount).padStart(5, "0");
	}
}

function renderCell(a: AdminActivity, field: SortField) {
	switch (field) {
		case "sport":
			return <span className="font-medium text-gray-800">{sportLabel(a.sport)}</span>;
		case "level":
			return a.level;
		case "coach":
			return <span className="text-text-light">{a.coach ?? "A definir"}</span>;
		case "price":
			return `${a.price} EUR`;
		case "programKey":
			return (
				<span
					className={`rounded px-1.5 py-0.5 text-xs font-medium ${a.programKey === "HOOPI" ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary"}`}
				>
					{a.programKey}
				</span>
			);
		case "location":
			return <span className="text-text-light">{a.location}</span>;
		case "schedule":
			return (
				<div className="space-y-0.5">
					{a.schedule.map((s) => (
						<div key={`${s.weekdayKey}-${s.startTime}`} className="text-xs text-text-light">
							<span className="font-medium text-gray-800">{s.weekday}</span> {s.startTime}-
							{s.endTime}
						</div>
					))}
				</div>
			);
		case "enrolledAthleteCount":
			return a.enrolledAthleteCount > 0 ? (
				<span className="inline-block rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
					{a.enrolledAthleteCount}
				</span>
			) : (
				<span className="text-text-light">0</span>
			);
	}
}
