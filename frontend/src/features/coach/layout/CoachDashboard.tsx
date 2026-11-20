import { useEffect, useState } from "react";
import { type CoachTodo, fetchCoachTodos } from "@/api/coachPhysical";
import { useAuth } from "@/auth/AuthContext";
import { FestiveGreeting } from "@/components/festive";
import { Alert, EmptyState, LoadingState, PageHeader, StatCard } from "@/components/ui";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { useFestivity } from "@/hooks/useFestivity";
import { t } from "@/i18n";
import { coachIsSimple, coachSports, FUTSAL } from "@/utils/sportRules";
import { CoachTodos } from "../components/CoachTodos";
import { NotACoachNotice } from "../components/NotACoachNotice";
import { TeamCard } from "../components/TeamCard";
import { TodaySessions } from "../components/TodaySessions";
import { useActiveSeasonTeams } from "../hooks/useActiveSeasonTeams";
import { useUpcomingSessions } from "../hooks/useUpcomingSessions";
import { OfflineGames } from "../live/components/OfflineGames";
import { useCoachProfile } from "../profile/CoachProfileContext";

export function CoachDashboard() {
	const { user } = useAuth();
	const { teams, loading, error, notACoach } = useActiveSeasonTeams();
	const { profile } = useCoachProfile();
	const festivity = useFestivity();
	// A coach of sports without games and physical data starts from today's trainings.
	const simple = coachIsSimple(coachSports(profile));
	const upcoming = useUpcomingSessions(simple && !notACoach);
	const athletes = distinctAthletes(teams);
	const [todos, setTodos] = useState<CoachTodo[] | null>(null);
	const [todoError, setTodoError] = useState<string | null>(null);

	useEffect(() => {
		if (notACoach) return;
		fetchCoachTodos()
			.then(setTodos)
			.catch((err) =>
				setTodoError(err instanceof Error ? err.message : t("coach.todos.errorLoad")),
			);
	}, [notACoach]);

	return (
		<div className="space-y-8">
			<PageHeader
				title={`${t("coach.dashboard.welcome")}${user?.name ? `, ${user.name}` : ""}`}
				subtitle={t("coach.dashboard.subtitle")}
			/>
			<FestiveGreeting festivity={festivity} name={user?.name} className="-mt-5" />

			{/* Only futsal games are recorded live, so only they are kept for offline. */}
			{coachSports(profile).includes(FUTSAL) && <OfflineGames />}
			{notACoach && <NotACoachNotice />}
			{error && <Alert>{error}</Alert>}
			{loading && <LoadingState />}

			{!loading && !error && !notACoach && (
				<>
					{simple && (
						<section aria-labelledby="coach-sessions-heading">
							<h2
								id="coach-sessions-heading"
								className="mb-3 text-lg font-semibold text-on-surface"
							>
								{t("coach.dashboard.sessionsTitle")}
							</h2>
							<TodaySessions
								sessions={upcoming.sessions}
								error={upcoming.error}
								today={upcoming.today}
							/>
						</section>
					)}

					<div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
						<StatCard
							label={t("coach.dashboard.teamsStat")}
							value={String(teams.length)}
							to="/treinador/equipas"
						/>
						<StatCard
							label={t("coach.dashboard.athletesStat")}
							value={String(athletes)}
							// The Atletas page lists everyone in the coach's activities; this counts each rostered athlete once.
							to="/treinador/equipas"
						/>
					</div>

					<CoachTodos todos={todos} error={todoError} />

					<section aria-labelledby="coach-teams-heading">
						<div className="mb-3 flex items-center justify-between">
							<h2 id="coach-teams-heading" className="text-lg font-semibold text-on-surface">
								{t("coach.myTeams.title")}
							</h2>
							<ButtonLink to="/treinador/equipas" variant="link">
								{t("coach.dashboard.allTeams")}
							</ButtonLink>
						</div>
						{teams.length === 0 ? (
							<EmptyState variant="card" message={t("coach.myTeams.noTeams")} />
						) : (
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
								{teams.map((team) => (
									<TeamCard key={team.id} team={team} />
								))}
							</div>
						)}
					</section>
				</>
			)}
		</div>
	);
}

/** Athletes across the coach's teams, each counted once even when they play on two teams. */
export function distinctAthletes(
	teams: readonly { athleteCount: number; athleteIds?: readonly string[] }[],
): number {
	if (teams.some((team) => team.athleteIds === undefined)) {
		return teams.reduce((total, team) => total + team.athleteCount, 0);
	}
	return new Set(teams.flatMap((team) => team.athleteIds ?? [])).size;
}
