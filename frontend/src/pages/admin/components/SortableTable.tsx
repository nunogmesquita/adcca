import { useMemo, useState } from "react";
import type { AdminActivity } from "../../../api/admin";
import { SPORTS } from "../../../data/constants";
import { type ColumnDef, DataTable } from "./DataTable";
import type { ExportColumn } from "./ExportDialog";
import { FilterBar, FilterSelect } from "./FilterBar";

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
		return [...s].filter((c) => c !== "").sort((a, b) => a.localeCompare(b, "pt"));
	}, [activities]);
	const availablePrograms = useMemo(
		() => [...new Set(activities.map((a) => a.programKey))].sort(),
		[activities],
	);
	const availableLocations = useMemo(
		() => [...new Set(activities.map((a) => a.location))].sort((a, b) => a.localeCompare(b, "pt")),
		[activities],
	);

	const hasActiveFilters = !!(
		search ||
		filterSport ||
		filterCoach ||
		filterProgram ||
		filterLocation
	);

	function clearFilters() {
		setSearch("");
		setFilterSport("");
		setFilterCoach("");
		setFilterProgram("");
		setFilterLocation("");
	}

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

	return (
		<div>
			<FilterBar
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder="Modalidade ou escalão..."
				hasActiveFilters={hasActiveFilters}
				onClearFilters={clearFilters}
			>
				<FilterSelect
					label="Modalidade"
					value={filterSport}
					onChange={setFilterSport}
					options={availableSports.map((s) => ({ value: s, label: sportLabel(s) }))}
					placeholder="Todas"
				/>
				<FilterSelect
					label="Treinador"
					value={filterCoach}
					onChange={setFilterCoach}
					options={[
						{ value: "__none__", label: "Sem treinador" },
						...availableCoaches.map((c) => ({ value: c, label: c })),
					]}
					placeholder="Todos"
				/>
				<FilterSelect
					label="Programa"
					value={filterProgram}
					onChange={setFilterProgram}
					options={availablePrograms.map((p) => ({ value: p, label: p }))}
					placeholder="Todos"
				/>
				<FilterSelect
					label="Local"
					value={filterLocation}
					onChange={setFilterLocation}
					options={availableLocations.map((l) => ({ value: l, label: l }))}
					placeholder="Todos"
				/>
			</FilterBar>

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
