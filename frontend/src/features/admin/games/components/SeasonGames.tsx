import { useState } from "react";
import {
	type AdminGame,
	createGame,
	fetchGameTeams,
	fetchTeamGames,
	updateGame,
} from "@/api/adminGames";
import { fetchClubs } from "@/api/opponentClubs";
import { SelectField } from "@/components/form/SelectField";
import { Alert, CreateButton, EmptyState, LoadingState } from "@/components/ui";
import { showSuccess } from "@/components/ui/SuccessToast";
import { lisbonParts } from "@/features/coach/calendar/calendarDates";
import { scoreLine } from "@/features/coach/calendar/gameForm";
import { dayTitle } from "@/features/coach/components/CalendarAgenda";
import { ClubCrest } from "@/features/games/components/ClubCrest";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { AdminGameDialog } from "./AdminGameDialog";
import { SeasonGrid } from "./SeasonGrid";

interface SeasonGamesProps {
	readonly season: string;
	readonly teamId: string;
	readonly onTeam: (teamId: string) => void;
}

/** One team's whole season: the games already marked, and a grid to add many jornadas at once. */
export function SeasonGames({ season, teamId, onTeam }: SeasonGamesProps) {
	const teams = useAsync(() => fetchGameTeams(season), [season], season !== "");
	const games = useAsync(() => fetchTeamGames(teamId), [teamId], teamId !== "");
	const clubs = useAsync(fetchClubs, []);
	const [editing, setEditing] = useState<AdminGame | "new" | null>(null);
	const team = teams.data?.find((x) => x.id === teamId) ?? null;
	const list = games.data ?? [];

	if (teams.status === "loading") return <LoadingState />;
	if (teams.status === "error")
		return (
			<Alert>
				{teams.error instanceof Error ? teams.error.message : t("games.club.loadError")}
			</Alert>
		);

	return (
		<section className="space-y-5">
			<div className="flex flex-wrap items-end gap-3">
				<div className="w-full sm:w-72">
					<SelectField
						label={t("games.admin.season.team")}
						value={teamId}
						onChange={onTeam}
						options={[
							{ value: "", label: t("games.admin.season.pickTeam") },
							...(teams.data ?? []).map((x) => ({ value: x.id, label: `${x.sport}, ${x.name}` })),
						]}
					/>
				</div>
				{team && (
					<p className="pb-2 text-sm text-text-light">
						{team.coaches.length > 0
							? t("games.admin.season.coaches", { names: team.coaches.join(", ") })
							: t("games.admin.season.noCoaches")}
					</p>
				)}
			</div>

			{team && (
				<>
					<div className="space-y-2">
						<div className="flex items-center justify-between gap-3">
							<h3 className="text-base font-semibold text-on-surface">
								{t("games.admin.season.games")}
							</h3>
							<CreateButton label={t("games.admin.season.add")} onClick={() => setEditing("new")} />
						</div>
						{games.status === "loading" && <LoadingState />}
						{games.status === "ready" && list.length === 0 && (
							<EmptyState message={t("games.admin.season.empty")} />
						)}
						{list.length > 0 && (
							<ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
								{list.map((game) => {
									const details = game.event.game;
									if (!details) return null;
									const when = lisbonParts(game.event.startsAt);
									return (
										<li key={game.event.id}>
											<button
												type="button"
												onClick={() => setEditing(game)}
												className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-surface-dim"
											>
												<span className="w-28 shrink-0 text-sm">
													<span className="block first-letter:uppercase">
														{dayTitle(when.date).split(",")[0]}
													</span>
													<span className="text-text-light">
														{when.date.split("-").reverse().slice(0, 2).join("/")}{" "}
														{game.event.timeTbd ? t("games.timeTbdShort") : when.time}
													</span>
												</span>
												<ClubCrest
													name={details.opponent}
													initials={details.opponentInitials}
													crestUrl={details.opponentCrestUrl}
												/>
												<span className="min-w-0 flex-1 truncate text-sm font-medium text-on-surface">
													{details.homeAway === "HOME"
														? `ADCCA vs ${details.opponent}`
														: `${details.opponent} vs ADCCA`}
												</span>
												{details.status !== "SCHEDULED" && (
													<span className="text-xs font-bold text-status-warning-text">
														{t(`games.status.${details.status}`)}
													</span>
												)}
												<span className="font-display text-lg font-extrabold tabular-nums text-navy">
													{scoreLine(details)}
												</span>
											</button>
										</li>
									);
								})}
							</ul>
						)}
					</div>
					<SeasonGrid
						team={team}
						season={season}
						clubs={clubs.data ?? []}
						takenDays={list.map((g) => lisbonParts(g.event.startsAt).date)}
						onSaved={(count) => {
							showSuccess(t("games.admin.season.saved", { count }));
							games.reload();
							clubs.reload();
						}}
					/>
				</>
			)}

			{editing && team && (
				<AdminGameDialog
					team={team}
					game={editing === "new" ? null : editing}
					onSave={async (input) => {
						if (editing === "new") await createGame(team.id, input);
						else await updateGame(team.id, editing.event.id, input);
						setEditing(null);
						games.reload();
					}}
					onDeleted={() => {
						setEditing(null);
						games.reload();
					}}
					onClose={() => setEditing(null)}
				/>
			)}
		</section>
	);
}
