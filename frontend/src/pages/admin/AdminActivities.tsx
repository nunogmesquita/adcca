import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	type AdminActivity,
	activateSeason,
	fetchAdminActivities,
	fetchSeasons,
	type Season,
} from "../../api/admin";
import { locationLabel, programLabel, sportLabel, weekdayLabel } from "../../data/constants";
import { ActivityForm } from "./components/ActivityForm";
import { AdminListPage } from "./components/AdminListPage";
import { CreateSeasonDialog } from "./components/CreateSeasonDialog";
import { type ColumnDef, DataTable } from "./components/DataTable";
import type { ExportColumn } from "./components/ExportDialog";
import { FilterBar, FilterSelect } from "./components/FilterBar";
import { SeasonSelector } from "./components/SeasonSelector";

type SortField =
	| "sport"
	| "level"
	| "coach"
	| "price"
	| "program"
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
	{ key: "program", label: "Programa" },
	{ key: "location", label: "Local" },
	{ key: "enrolledAthleteCount", label: "Atletas" },
];

const EXPORT_COLUMNS: ExportColumn[] = COLUMNS.map((c) => ({ key: c.key, label: c.label }));

export function AdminActivities() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState<string>("");
	const [activities, setActivities] = useState<AdminActivity[]>([]);
	const [loading, setLoading] = useState(true);
	const [editingActivity, setEditingActivity] = useState<AdminActivity | null>(null);
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showCreateSeason, setShowCreateSeason] = useState(false);

	const [search, setSearch] = useState("");
	const [filterSport, setFilterSport] = useState("");
	const [filterCoach, setFilterCoach] = useState("");
	const [filterProgram, setFilterProgram] = useState("");
	const [filterLocation, setFilterLocation] = useState("");
	const [sortField, setSortField] = useState<SortField>("sport");
	const [sortDir, setSortDir] = useState<SortDir>("asc");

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
		fetchAdminActivities(selectedSeason)
			.then((data) => {
				setActivities(data);
				if (id) {
					const match = data.find((a) => a.id === id);
					if (match) setEditingActivity(match);
				}
			})
			.finally(() => setLoading(false));
	}, [selectedSeason, id]);

	function refreshActivities() {
		if (!selectedSeason) return;
		fetchAdminActivities(selectedSeason).then(setActivities);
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
		() => [...new Set(activities.map((a) => a.program))].sort(),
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
			if (filterProgram && a.program !== filterProgram) return false;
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
				sport: sportLabel(a.sport),
				level: a.level,
				schedule: a.schedule
					.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
					.join(", "),
				coach: a.coach ?? "A definir",
				price: `${a.price} EUR`,
				program: programLabel(a.program),
				location: locationLabel(a.location),
				enrolledAthleteCount: String(a.enrolledAthleteCount),
			})),
		[filtered],
	);

	if (showCreateForm || editingActivity) {
		return (
			<ActivityForm
				season={selectedSeason}
				activity={editingActivity}
				startEditing={!!editingActivity}
				onSave={() => {
					setShowCreateForm(false);
					const editId = editingActivity?.id;
					setEditingActivity(null);
					refreshActivities();
					navigate(editId ? `/admin/atividades/${editId}` : "/admin/atividades");
				}}
				onCancel={() => {
					setShowCreateForm(false);
					const editId = editingActivity?.id;
					setEditingActivity(null);
					navigate(editId ? `/admin/atividades/${editId}` : "/admin/atividades");
				}}
				onDelete={() => {
					setEditingActivity(null);
					refreshActivities();
					navigate("/admin/atividades");
				}}
			/>
		);
	}

	return (
		<AdminListPage
			title="Atividades"
			subtitle="Gestão de atividades por época"
			createLabel="Criar atividade"
			onCreate={() => setShowCreateForm(true)}
		>
			<SeasonSelector
				seasons={seasons}
				selected={selectedSeason}
				onSelect={setSelectedSeason}
				onActivate={handleActivate}
				onCreateSeason={() => setShowCreateSeason(true)}
			/>

			{loading ? (
				<p className="mt-6 text-sm text-text-light">A carregar...</p>
			) : activities.length === 0 ? (
				<p className="mt-6 text-sm text-text-light">Nenhuma atividade nesta época.</p>
			) : (
				<div className="mt-6">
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
							options={availablePrograms.map((p) => ({ value: p, label: programLabel(p) }))}
							placeholder="Todos"
						/>
						<FilterSelect
							label="Local"
							value={filterLocation}
							onChange={setFilterLocation}
							options={availableLocations.map((l) => ({ value: l, label: locationLabel(l) }))}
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
						onRowClick={(a) => navigate(`/admin/atividades/${a.id}`)}
						exportTitle={`Atividades - ${selectedSeason}`}
						exportColumns={EXPORT_COLUMNS}
						exportData={exportData}
						entityLabel="atividades"
						onBulkDelete={() => {}}
					/>
				</div>
			)}

			{showCreateSeason && (
				<CreateSeasonDialog
					seasons={seasons}
					activities={activities}
					onCreated={() => {
						setShowCreateSeason(false);
						refreshSeasons();
					}}
					onClose={() => setShowCreateSeason(false)}
				/>
			)}
		</AdminListPage>
	);
}

// --- Helpers ---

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
		case "program":
			return a.program;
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
		case "program":
			return (
				<span
					className={`rounded px-1.5 py-0.5 text-xs font-medium ${a.program === "HOOPI" ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary"}`}
				>
					{programLabel(a.program)}
				</span>
			);
		case "location":
			return <span className="text-text-light">{locationLabel(a.location)}</span>;
		case "schedule":
			return (
				<div className="space-y-0.5">
					{a.schedule.map((s) => (
						<div key={`${s.weekday}-${s.startTime}`} className="text-xs text-text-light">
							<span className="font-medium text-gray-800">{weekdayLabel(s.weekday)}</span>{" "}
							{s.startTime}-{s.endTime}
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
