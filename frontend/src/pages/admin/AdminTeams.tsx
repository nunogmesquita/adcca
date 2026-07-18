import { DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
	type AdminActivity,
	type Coach,
	fetchAdminActivities,
	fetchCoaches,
} from "../../api/admin";
import {
	addAthletesToTeam,
	createTeam,
	deleteTeam,
	fetchTeams,
	removeAthleteFromTeam,
	type ScheduleSlotRequest,
	type Team,
	updateJerseyNumber,
	updateTeam,
} from "../../api/teams";
import { AddAthleteModal, CreateTeamDialog, DraggableAthlete, TeamCard } from "./components/teams";

// Sports available for filtering
const SPORTS = [
	{ key: "FUTSAL", label: "Futsal" },
	{ key: "VOLEIBOL", label: "Voleibol" },
	{ key: "XADREZ", label: "Xadrez" },
	{ key: "DANCA_CRIATIVA", label: "Dança Criativa" },
	{ key: "GINASTICA", label: "Ginástica" },
	{ key: "ADAPT_MEIO_AQUATICO", label: "Adapt. Meio Aquático" },
	{ key: "PATINAGEM", label: "Patinagem" },
	{ key: "TENIS", label: "Ténis" },
	{ key: "KARATE", label: "Karaté" },
];

interface AvailableAthlete {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
}

export function AdminTeams() {
	const [sport, setSport] = useState("FUTSAL");
	const [activityFilter, setActivityFilter] = useState<string>("all");
	const [coachFilter, setCoachFilter] = useState<string>("all");
	const [teams, setTeams] = useState<Team[]>([]);
	const [activities, setActivities] = useState<AdminActivity[]>([]);
	const [coaches, setCoaches] = useState<Coach[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	// Modal state
	const [showCreateDialog, setShowCreateDialog] = useState(false);
	const [editingTeam, setEditingTeam] = useState<Team | null>(null);
	const [addAthleteTeamId, setAddAthleteTeamId] = useState<string | null>(null);
	const [deletingTeam, setDeletingTeam] = useState<Team | null>(null);

	// DnD sensors — require 8px of movement before starting a drag
	const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

	// Load data
	const loadData = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const [teamsData, activitiesData, coachesData] = await Promise.all([
				fetchTeams(sport),
				fetchAdminActivities(),
				fetchCoaches(),
			]);
			setTeams(teamsData);
			setActivities(activitiesData);
			setCoaches(coachesData);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao carregar dados");
		} finally {
			setLoading(false);
		}
	}, [sport]);

	useEffect(() => {
		loadData();
	}, [loadData]);

	// Filtered activities for current sport
	const sportActivities = useMemo(
		() => activities.filter((a) => a.sportKey === sport),
		[activities, sport],
	);

	// Filtered teams by activity and coach
	const filteredTeams = useMemo(() => {
		let result = teams;
		if (activityFilter !== "all") {
			result = result.filter((t) => t.activityId === activityFilter);
		}
		if (coachFilter !== "all") {
			result = result.filter((t) => t.coach?.id === coachFilter);
		}
		return result;
	}, [teams, activityFilter, coachFilter]);

	// Current season from activities (all teams are in the active season)
	const currentSeason = useMemo(() => sportActivities[0]?.season, [sportActivities]);

	// Available athletes: athletes enrolled in activities of the selected sport
	// that are NOT already in any displayed team
	const assignedAthleteIds = useMemo(() => {
		const ids = new Set<string>();
		for (const team of filteredTeams) {
			for (const athlete of team.athletes) {
				ids.add(athlete.id);
			}
		}
		return ids;
	}, [filteredTeams]);

	// Collect athletes from all teams for the current sport to build the "available" pool
	// In a real scenario you'd fetch enrolled athletes; for now use all athletes from teams response
	// plus we need a dedicated endpoint. We'll derive from activity enrollments.
	// For the MVP, we collect unique athletes from all teams in this sport as "known",
	// and any not in filtered teams are "available".
	// However, the proper source is the enrollments. Let's fetch athletes from the admin API.
	const [enrolledAthletes, setEnrolledAthletes] = useState<AvailableAthlete[]>([]);

	useEffect(() => {
		// Fetch athletes that are enrolled in this sport (via enrollments)
		import("../../api/admin").then(({ fetchAdminEnrollments }) => {
			fetchAdminEnrollments().then((enrollments) => {
				const athleteMap = new Map<string, AvailableAthlete>();
				for (const enrollment of enrollments) {
					const hasSport = enrollment.selections.some((s) => s.sportKey === sport);
					if (hasSport) {
						athleteMap.set(enrollment.athlete.id, {
							id: enrollment.athlete.id,
							name: enrollment.athlete.name,
							birthDate: enrollment.athlete.birthDate,
							gender: enrollment.athlete.gender,
						});
					}
				}
				setEnrolledAthletes(Array.from(athleteMap.values()));
			});
		});
	}, [sport]);

	const availableAthletes = useMemo(
		() => enrolledAthletes.filter((a) => !assignedAthleteIds.has(a.id)),
		[enrolledAthletes, assignedAthleteIds],
	);

	// --- Handlers ---

	const handleDragEnd = async (event: DragEndEvent) => {
		const { active, over } = event;
		if (!over) return;

		const athleteId = active.data.current?.athleteId as string | undefined;
		const sourceTeamId = active.data.current?.sourceTeamId as string | undefined;
		const targetTeamId =
			(over.data.current?.teamId as string) ?? over.id?.toString().replace("team-", "");

		if (!athleteId || !targetTeamId || sourceTeamId === targetTeamId) return;

		try {
			if (sourceTeamId) {
				await removeAthleteFromTeam(sourceTeamId, athleteId);
				setTeams((prev) =>
					prev.map((t) =>
						t.id === sourceTeamId
							? { ...t, athletes: t.athletes.filter((a) => a.id !== athleteId) }
							: t,
					),
				);
			}
			const updated = await addAthletesToTeam(targetTeamId, { athleteIds: [athleteId] });
			setTeams((prev) => prev.map((t) => (t.id === targetTeamId ? updated : t)));
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao mover atleta");
		}
	};

	const handleRemoveAthlete = async (teamId: string, athleteId: string) => {
		try {
			await removeAthleteFromTeam(teamId, athleteId);
			setTeams((prev) =>
				prev.map((t) =>
					t.id === teamId ? { ...t, athletes: t.athletes.filter((a) => a.id !== athleteId) } : t,
				),
			);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao remover atleta");
		}
	};

	const handleUpdateJersey = async (teamId: string, athleteId: string, jersey: number | null) => {
		try {
			const updated = await updateJerseyNumber(teamId, athleteId, { jerseyNumber: jersey });
			setTeams((prev) => prev.map((t) => (t.id === teamId ? updated : t)));
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao atualizar número");
		}
	};

	const handleCreateTeam = async (
		name: string,
		activityId: string,
		coachId: string | undefined,
		schedule: ScheduleSlotRequest[] | undefined,
	) => {
		try {
			const created = await createTeam({ activityId, name, coachId, schedule });
			setTeams((prev) => [...prev, created]);
			setShowCreateDialog(false);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao criar equipa");
		}
	};

	const handleEditTeam = async (
		name: string,
		_activityId: string,
		coachId: string | undefined,
		schedule: ScheduleSlotRequest[] | undefined,
	) => {
		if (!editingTeam) return;
		try {
			const updated = await updateTeam(editingTeam.id, {
				name,
				coachId: coachId ?? null,
				schedule,
			});
			setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
			setEditingTeam(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao atualizar equipa");
		}
	};

	const handleDeleteTeam = async () => {
		if (!deletingTeam) return;
		try {
			await deleteTeam(deletingTeam.id);
			setTeams((prev) => prev.filter((t) => t.id !== deletingTeam.id));
			setDeletingTeam(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao eliminar equipa");
		}
	};

	const handleAddAthleteConfirm = async (athleteIds: string[]) => {
		if (!addAthleteTeamId) return;
		try {
			const updated = await addAthletesToTeam(addAthleteTeamId, { athleteIds });
			setTeams((prev) => prev.map((t) => (t.id === addAthleteTeamId ? updated : t)));
			setAddAthleteTeamId(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao adicionar atletas");
		}
	};

	// --- Render ---

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-gray-800">Equipas</h1>
					<p className="mt-1 text-sm text-text-light">Gestão de equipas por modalidade e escalão</p>
				</div>
				<button
					type="button"
					onClick={() => setShowCreateDialog(true)}
					className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 cursor-pointer"
				>
					+ Nova equipa
				</button>
			</div>

			{/* Filters */}
			<div className="mt-5 flex flex-wrap items-center gap-4">
				<div>
					<label htmlFor="sport-filter" className="block text-xs font-medium text-text-light">
						Modalidade
					</label>
					<select
						id="sport-filter"
						value={sport}
						onChange={(e) => {
							setSport(e.target.value);
							setActivityFilter("all");
							setCoachFilter("all");
						}}
						className="mt-1 rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
					>
						{SPORTS.map((s) => (
							<option key={s.key} value={s.key}>
								{s.label}
							</option>
						))}
					</select>
				</div>

				<div>
					<label htmlFor="activity-filter" className="block text-xs font-medium text-text-light">
						Escalão / Atividade
					</label>
					<select
						id="activity-filter"
						value={activityFilter}
						onChange={(e) => setActivityFilter(e.target.value)}
						className="mt-1 rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
					>
						<option value="all">Todos</option>
						{sportActivities.map((a) => (
							<option key={a.id} value={a.id}>
								{a.level}
							</option>
						))}
					</select>
				</div>

				<div>
					<label htmlFor="coach-filter" className="block text-xs font-medium text-text-light">
						Treinador
					</label>
					<select
						id="coach-filter"
						value={coachFilter}
						onChange={(e) => setCoachFilter(e.target.value)}
						className="mt-1 rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
					>
						<option value="all">Todos</option>
						{coaches.map((c) => (
							<option key={c.id} value={c.id}>
								{c.name}
							</option>
						))}
					</select>
				</div>
			</div>

			{/* Error banner */}
			{error && (
				<div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
					{error}
					<button
						type="button"
						onClick={() => setError(null)}
						className="ml-3 font-medium underline cursor-pointer"
					>
						Fechar
					</button>
				</div>
			)}

			{/* Loading */}
			{loading && <p className="mt-6 text-sm text-text-light">A carregar...</p>}

			{/* Teams grid with DnD */}
			{!loading && (
				<DndContext sensors={sensors} onDragEnd={handleDragEnd}>
					<div className="mt-6">
						{filteredTeams.length === 0 ? (
							<div className="rounded-xl border border-dashed border-border bg-white p-8 text-center">
								<p className="text-sm text-text-light">
									Nenhuma equipa criada para esta modalidade.
								</p>
								<button
									type="button"
									onClick={() => setShowCreateDialog(true)}
									className="mt-3 text-sm font-medium text-primary hover:underline cursor-pointer"
								>
									Criar primeira equipa
								</button>
							</div>
						) : (
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
								{filteredTeams.map((team) => (
									<TeamCard
										key={team.id}
										team={team}
										season={currentSeason}
										onRemoveAthlete={handleRemoveAthlete}
										onUpdateJersey={handleUpdateJersey}
										onAddAthleteClick={setAddAthleteTeamId}
										onEditTeam={setEditingTeam}
										onDeleteTeam={setDeletingTeam}
									/>
								))}
							</div>
						)}

						{/* Available athletes pool */}
						{availableAthletes.length > 0 && (
							<div className="mt-8">
								<h2 className="text-sm font-semibold uppercase tracking-wider text-text-light">
									Atletas disponíveis ({availableAthletes.length})
								</h2>
								<p className="mt-1 text-xs text-text-light">
									Arraste para uma equipa ou use o botão "+" na equipa
								</p>
								<div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
									{availableAthletes.map((athlete) => (
										<DraggableAthlete key={athlete.id} athlete={athlete} />
									))}
								</div>
							</div>
						)}
					</div>
				</DndContext>
			)}

			{/* Create Team Dialog */}
			{showCreateDialog && (
				<CreateTeamDialog
					coaches={coaches}
					activities={activities}
					onConfirm={handleCreateTeam}
					onCancel={() => setShowCreateDialog(false)}
				/>
			)}

			{/* Edit Team Dialog */}
			{editingTeam && (
				<CreateTeamDialog
					coaches={coaches}
					activities={activities}
					onConfirm={handleEditTeam}
					onCancel={() => setEditingTeam(null)}
					initialName={editingTeam.name}
					initialCoachId={editingTeam.coach?.id}
					initialActivityId={editingTeam.activityId}
					initialSchedule={editingTeam.schedule.map((s) => ({
						weekday: s.weekdayKey,
						startTime: s.startTime,
						endTime: s.endTime,
					}))}
					title="Editar equipa"
					editMode
				/>
			)}

			{/* Delete Team Confirmation */}
			{deletingTeam && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
					<div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-lg">
						<h3 className="font-heading text-lg font-semibold text-gray-800">Eliminar equipa</h3>
						<p className="mt-2 text-sm text-text-light">
							Tem a certeza que pretende eliminar a equipa <strong>{deletingTeam.name}</strong>?
							{deletingTeam.athletes.length > 0 && (
								<span className="mt-1 block text-amber-700">
									Esta equipa tem {deletingTeam.athletes.length} atleta
									{deletingTeam.athletes.length !== 1 ? "s" : ""} atribuído
									{deletingTeam.athletes.length !== 1 ? "s" : ""}.
								</span>
							)}
						</p>
						<div className="mt-5 flex justify-end gap-3">
							<button
								type="button"
								onClick={() => setDeletingTeam(null)}
								className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
							>
								Cancelar
							</button>
							<button
								type="button"
								onClick={handleDeleteTeam}
								className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
							>
								Eliminar
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Add Athlete Modal */}
			{addAthleteTeamId && (
				<AddAthleteModal
					availableAthletes={availableAthletes}
					onConfirm={handleAddAthleteConfirm}
					onCancel={() => setAddAthleteTeamId(null)}
				/>
			)}
		</div>
	);
}
