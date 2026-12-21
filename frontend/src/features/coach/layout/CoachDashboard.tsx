import { useEffect, useState } from "react";
import { Link } from "react-router";
import { fetchGamesOverview, type TeamGamesOverview } from "@/api/coachDashboard";
import { waiveInjury } from "@/api/coachGameExtras";
import { finishGame } from "@/api/coachLive";
import { type CoachTodo, fetchCoachTodos } from "@/api/coachPhysical";
import { useAuth } from "@/auth/AuthContext";
import { FestiveGreeting } from "@/components/festive";
import { Alert, EmptyState, LoadingState, PageHeader } from "@/components/ui";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { useFestivity } from "@/hooks/useFestivity";
import { t } from "@/i18n";
import { coachSports, FUTSAL } from "@/utils/sportRules";
import { CoachTodos } from "../components/CoachTodos";
import { NotACoachNotice } from "../components/NotACoachNotice";
import { TeamGamesCards } from "../components/TeamGamesCards";
import { TodaySessions } from "../components/TodaySessions";
import { useActiveSeasonTeams } from "../hooks/useActiveSeasonTeams";
import { useUpcomingSessions } from "../hooks/useUpcomingSessions";
import { OfflineGames } from "../live/components/OfflineGames";
import { useCoachProfile } from "../profile/CoachProfileContext";

/**
 * The coach's Início, most pressing first: each team's last and next game, the week's trainings,
 * the alerts, and a link to each team. No counting cards.
 */
export function CoachDashboard() {
	const { user } = useAuth();
	const { teams, loading, error, notACoach } = useActiveSeasonTeams();
	const { profile } = useCoachProfile();
	const festivity = useFestivity();
	const upcoming = useUpcomingSessions(!notACoach);
	const [todos, setTodos] = useState<CoachTodo[] | null>(null);
	const [todoError, setTodoError] = useState<string | null>(null);
	const [games, setGames] = useState<TeamGamesOverview[]>([]);
	const [gamesError, setGamesError] = useState<string | null>(null);

	useEffect(() => {
		if (notACoach) return;
		fetchCoachTodos()
			.then(setTodos)
			.catch((err) =>
				setTodoError(err instanceof Error ? err.message : t("coach.todos.errorLoad")),
			);
		fetchGamesOverview()
			// A team with no game this season, played or coming, has nothing to show here.
			.then((list) => setGames(list.filter((team) => team.last || team.next)))
			.catch((err) =>
				setGamesError(err instanceof Error ? err.message : t("coach.dashboard.gamesError")),
			);
	}, [notACoach]);

	const waive = async (todo: CoachTodo) => {
		if (!todo.teamId || !todo.eventId || !todo.athleteId) return;
		try {
			await waiveInjury(todo.teamId, todo.eventId, todo.athleteId);
			setTodos((list) => list?.filter((item) => item !== todo) ?? null);
		} catch (err) {
			setTodoError(err instanceof Error ? err.message : t("coach.todos.errorLoad"));
		}
	};

	const finish = async (todo: CoachTodo) => {
		if (!todo.teamId || !todo.eventId) return;
		try {
			await finishGame(todo.teamId, todo.eventId);
			setTodos((list) => list?.filter((item) => item !== todo) ?? null);
		} catch (err) {
			setTodoError(err instanceof Error ? err.message : t("coach.todos.errorLoad"));
		}
	};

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
					{gamesError && <Alert>{gamesError}</Alert>}
					{games.length > 0 && (
						<section aria-labelledby="coach-games-heading" className="space-y-3">
							<h2 id="coach-games-heading" className="text-lg font-semibold text-on-surface">
								{t("coach.dashboard.games")}
							</h2>
							{games.map((team) => (
								<TeamGamesCards key={team.teamId} team={team} />
							))}
						</section>
					)}

					<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
						<section aria-labelledby="coach-sessions-heading">
							<h2
								id="coach-sessions-heading"
								className="mb-3 text-lg font-semibold text-on-surface"
							>
								{t("coach.dashboard.week")}
							</h2>
							<TodaySessions
								sessions={upcoming.sessions}
								error={upcoming.error}
								today={upcoming.today}
							/>
						</section>
						<CoachTodos
							todos={todos}
							error={todoError}
							onWaive={(todo) => void waive(todo)}
							onFinishGame={(todo) => void finish(todo)}
						/>
					</div>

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
							<ul className="flex flex-wrap gap-3">
								{teams.map((team) => (
									<li key={team.id}>
										<Link
											to={`/treinador/equipas/${team.id}`}
											className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm transition hover:border-primary"
										>
											<strong className="font-semibold text-on-surface">{team.name}</strong>
											<span className="text-text-light">
												{t(
													team.athleteCount === 1
														? "coach.myTeams.athleteCount"
														: "coach.myTeams.athleteCountPlural",
													{ count: String(team.athleteCount) },
												)}
											</span>
										</Link>
									</li>
								))}
							</ul>
						)}
					</section>
				</>
			)}
		</div>
	);
}
