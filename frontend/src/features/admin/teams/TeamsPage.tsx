import { DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { type AdminActivity, fetchAdminActivities, fetchSports } from "@/api/activities";
import { type Coach, fetchCoaches } from "@/api/coaches";
import {
	type AvailableAthlete,
	addAthletesToTeam,
	type CreateTeamRequest,
	createTeam,
	deleteTeam,
	fetchAvailableAthletes,
	fetchTeams,
	moveAthleteToTeam,
	type RosterEntryUpdate,
	removeAthleteFromTeam,
	type Team,
	updateRosterEntry,
	updateTeam,
} from "@/api/teams";
import { ConfirmDialog, EmptyState, LoadingState, PageHeader } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { useRememberedSeasonSelection } from "@/hooks/useRememberedSeasonSelection";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { AddAthleteModal, DraggableAthlete, TeamCard, TeamDialog } from "./components";

const actionFailed = (what: "loadData" | "moveAthlete" | "removeAthlete" | "deleteTeam") =>
	t("common.errorGeneric", { action: t(`common.errorActions.${what}`) });

export function TeamsPage() {
	// The dashboard's "por distribuir" rows link here with the athlete's sport and level.
	const [searchParams] = useSearchParams();
	const [sports, setSports] = useState<string[]>([]);
	const [sport, setSport] = useState(searchParams.get("modalidade") ?? "");
	const [levelFilter, setLevelFilter] = useState<string>(searchParams.get("escalao") ?? "all");
	const [teams, setTeams] = useState<Team[]>([]);
	const [activities, setActivities] = useState<AdminActivity[]>([]);
	const [coaches, setCoaches] = useState<Coach[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const { status: seasonStatus } = useActiveSeasonStatus();
	// Starts on the active season; the selector shows another one's teams.
	const season = useRememberedSeasonSelection("equipas");
	const { selectedSeason } = season;
	const seasonReady =
		seasonStatus !== "loading" && seasonStatus !== "none" && selectedSeason !== "";

	// Modal state
	const [editing, setEditing] = useState<Team | "new" | null>(null);
	const [addAthleteTeamId, setAddAthleteTeamId] = useState<string | null>(null);
	const [deletingTeam, setDeletingTeam] = useState<Team | null>(null);

	// DnD sensors — require 8px of movement before starting a drag
	const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

	// Fetch available sports on mount
	useEffect(() => {
		fetchSports().then(
			(data) => {
				setSports(data);
				setSport((prev) => prev || (data[0] ?? ""));
			},
			() => {
				// Without sports there is nothing to load the teams for: show why instead of a spinner.
				setError(actionFailed("loadData"));
				setLoading(false);
			},
		);
	}, []);

	// Load teams + activities when sport or level changes
	const loadData = useCallback(async () => {
		if (!sport || !seasonReady) return;
		setLoading(true);
		setError(null);
		try {
			const level = levelFilter !== "all" ? levelFilter : undefined;
			const [teamsData, activitiesData, coachesData] = await Promise.all([
				fetchTeams(sport, selectedSeason, level),
				fetchAdminActivities(selectedSeason),
				fetchCoaches(),
			]);
			setTeams(teamsData);
			setActivities(activitiesData);
			setCoaches(coachesData);
		} catch (err) {
			setError(errorMessage(err, actionFailed("loadData")));
		} finally {
			setLoading(false);
		}
	}, [sport, levelFilter, seasonReady, selectedSeason]);

	useEffect(() => {
		loadData();
	}, [loadData]);

	// Filtered activities for current sport (for the level dropdown options)
	const sportActivities = useMemo(
		() => activities.filter((a) => a.sport === sport),
		[activities, sport],
	);

	// Available levels (unique) for the dropdown
	const sportLevels = useMemo(() => {
		const levels = [...new Set(sportActivities.map((a) => a.level))];
		return levels.sort((a, b) => a.localeCompare(b));
	}, [sportActivities]);

	// Current season from activities
	const currentSeason = useMemo(() => sportActivities[0]?.season, [sportActivities]);

	// Available athletes from backend (filtered by sport + level)
	const [availableAthletes, setAvailableAthletes] = useState<AvailableAthlete[]>([]);

	const refreshAvailableAthletes = useCallback(() => {
		if (!sport || !seasonReady) return;
		const level = levelFilter !== "all" ? levelFilter : undefined;
		fetchAvailableAthletes(sport, level, selectedSeason)
			.then(setAvailableAthletes)
			.catch(() => {
				setAvailableAthletes([]);
			});
	}, [sport, levelFilter, seasonReady, selectedSeason]);

	useEffect(() => {
		refreshAvailableAthletes();
	}, [refreshAvailableAthletes]);

	// --- Handlers ---

	function removeAthleteFromTeamState(teamId: string, athleteId: string) {
		setTeams((prev) =>
			prev.map((team) =>
				team.id === teamId
					? { ...team, athletes: team.athletes.filter((a) => a.id !== athleteId) }
					: team,
			),
		);
	}

	const showTeam = (updated: Team) =>
		setTeams((prev) => prev.map((team) => (team.id === updated.id ? updated : team)));

	/** Does something the page itself asked for, and says why above the teams when it fails. */
	async function attempt(what: Parameters<typeof actionFailed>[0], work: () => Promise<void>) {
		setError(null);
		try {
			await work();
		} catch (err) {
			setError(errorMessage(err, actionFailed(what)));
		}
	}

	const handleDragEnd = async (event: DragEndEvent) => {
		const { active, over } = event;
		if (!over) return;

		const athleteId = active.data.current?.athleteId as string | undefined;
		const sourceTeamId = active.data.current?.sourceTeamId as string | undefined;
		const targetTeamId =
			(over.data.current?.teamId as string) ?? over.id?.toString().replace("team-", "");

		if (!athleteId || !targetTeamId || sourceTeamId === targetTeamId) return;

		await attempt("moveAthlete", async () => {
			const updated = sourceTeamId
				? await moveAthleteToTeam(targetTeamId, { athleteId, fromTeamId: sourceTeamId })
				: await addAthletesToTeam(targetTeamId, { athleteIds: [athleteId] });
			if (sourceTeamId) removeAthleteFromTeamState(sourceTeamId, athleteId);
			showTeam(updated);
			refreshAvailableAthletes();
		});
	};

	const handleRemoveAthlete = (teamId: string, athleteId: string) =>
		attempt("removeAthlete", async () => {
			await removeAthleteFromTeam(teamId, athleteId);
			removeAthleteFromTeamState(teamId, athleteId);
			refreshAvailableAthletes();
		});

	const handleUpdateRosterEntry = async (
		teamId: string,
		athleteId: string,
		entry: RosterEntryUpdate,
	) => showTeam(await updateRosterEntry(teamId, athleteId, entry));

	const handleSaveTeam = async ({ activityId, ...changes }: CreateTeamRequest) => {
		if (editing === "new") {
			const created = await createTeam({ activityId, ...changes });
			setTeams((prev) => [...prev, created]);
		} else if (editing) {
			showTeam(await updateTeam(editing.id, changes));
		}
		setEditing(null);
	};

	const handleDeleteTeam = (team: Team) => {
		setDeletingTeam(null);
		return attempt("deleteTeam", async () => {
			await deleteTeam(team.id);
			setTeams((prev) => prev.filter((other) => other.id !== team.id));
		});
	};

	const handleAddAthletes = async (teamId: string, athleteIds: string[]) => {
		showTeam(await addAthletesToTeam(teamId, { athleteIds }));
		setAddAthleteTeamId(null);
		refreshAvailableAthletes();
	};

	// --- Render ---

	function buildDeleteMessage(team: Team | null): string {
		if (!team) return "";
		const base = t("admin.teams.deleteMessage", { name: team.name });
		const count = team.athletes.length;
		if (count === 0) return base;
		const plural = count !== 1 ? "s" : "";
		return t("admin.teams.deleteMessageWithAthletes", { base, count: String(count), plural });
	}

	if (seasonStatus === "none") {
		return (
			<div>
				<PageHeader title={t("admin.teams.title")} />
				<NoActiveSeasonState className="mt-6" />
			</div>
		);
	}

	return (
		<AdminListPage
			title={t("admin.teams.title")}
			subtitle={t("admin.teams.subtitle")}
			seasonSelector={<SeasonSelector season={season} />}
			createLabel={t("admin.teams.createBtn")}
			onCreate={() => setEditing("new")}
		>
			{/* Filters */}
			<div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-4">
				<div className="min-w-0">
					<label htmlFor="sport-filter" className="block text-xs font-medium text-text-light">
						{t("admin.teams.filterSport")}
					</label>
					<select
						id="sport-filter"
						value={sport}
						onChange={(e) => {
							setSport(e.target.value);
							setLevelFilter("all");
						}}
						className="form-input mt-1 w-full sm:w-auto sm:min-w-40"
					>
						{sports.map((s) => (
							<option key={s} value={s}>
								{s}
							</option>
						))}
					</select>
				</div>

				<div className="min-w-0">
					<label htmlFor="level-filter" className="block text-xs font-medium text-text-light">
						{t("admin.teams.filterLevel")}
					</label>
					<select
						id="level-filter"
						value={levelFilter}
						onChange={(e) => setLevelFilter(e.target.value)}
						className="form-input mt-1 w-full sm:w-auto sm:min-w-40"
					>
						<option value="all">{t("admin.teams.filterLevelAll")}</option>
						{sportLevels.map((level) => (
							<option key={level} value={level}>
								{level}
							</option>
						))}
					</select>
				</div>
			</div>

			{/* Error banner */}
			{error && (
				<div className="mt-4 rounded-lg border border-status-danger-text/30 bg-status-danger-bg px-4 py-3 text-sm text-status-danger-text">
					{error}
					<button
						type="button"
						onClick={() => setError(null)}
						className="ml-3 font-medium underline cursor-pointer"
					>
						{t("common.close")}
					</button>
				</div>
			)}

			{/* Loading */}
			{loading && <LoadingState className="mt-6" />}

			{/* Teams grid with DnD */}
			{!loading && (
				<DndContext sensors={sensors} onDragEnd={handleDragEnd}>
					<div className="mt-6">
						{teams.length === 0 ? (
							<div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
								<EmptyState variant="section" message={t("admin.teams.emptyState")} />
								<Button onClick={() => setEditing("new")} variant="link" className="mt-3">
									{t("admin.teams.createFirst")}
								</Button>
							</div>
						) : (
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
								{teams.map((team) => (
									<TeamCard
										key={team.id}
										team={team}
										season={currentSeason}
										onRemoveAthlete={handleRemoveAthlete}
										onUpdateRosterEntry={handleUpdateRosterEntry}
										onAddAthleteClick={setAddAthleteTeamId}
										onEditTeam={setEditing}
										onDeleteTeam={setDeletingTeam}
									/>
								))}
							</div>
						)}

						{/* Available athletes pool */}
						{availableAthletes.length > 0 && (
							<div className="mt-8">
								<h2 className="text-sm font-semibold uppercase tracking-wider text-text-light">
									{t("admin.teams.availableAthletes", { count: String(availableAthletes.length) })}
								</h2>
								<p className="mt-1 text-xs text-text-light">{t("admin.teams.dragHint")}</p>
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

			{editing && (
				<TeamDialog
					team={editing === "new" ? null : editing}
					sports={sports}
					coaches={coaches}
					activities={activities}
					onSave={handleSaveTeam}
					onClose={() => setEditing(null)}
				/>
			)}

			<ConfirmDialog
				open={deletingTeam !== null}
				title={t("admin.teams.deleteTitle")}
				message={buildDeleteMessage(deletingTeam)}
				onConfirm={() => deletingTeam && handleDeleteTeam(deletingTeam)}
				onCancel={() => setDeletingTeam(null)}
			/>

			{addAthleteTeamId && (
				<AddAthleteModal
					availableAthletes={availableAthletes}
					onAdd={(athleteIds) => handleAddAthletes(addAthleteTeamId, athleteIds)}
					onClose={() => setAddAthleteTeamId(null)}
				/>
			)}
		</AdminListPage>
	);
}
