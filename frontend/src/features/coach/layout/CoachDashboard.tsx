import { useEffect, useState } from "react";
import { Link } from "react-router";
import { type CoachTodo, fetchCoachTodos } from "@/api/coachPhysical";
import { useAuth } from "@/auth/AuthContext";
import { Alert, EmptyState, StatCard } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { CoachTodos } from "../components/CoachTodos";
import { NotACoachNotice } from "../components/NotACoachNotice";
import { TeamCard } from "../components/TeamCard";
import { useActiveSeasonTeams } from "../hooks/useActiveSeasonTeams";
import { useCoachProfile } from "../profile/CoachProfileContext";
import { licenseStatus } from "../profile/licenseStatus";

export function CoachDashboard() {
	const { user } = useAuth();
	const { teams, loading, error, notACoach } = useActiveSeasonTeams();
	const { profile } = useCoachProfile();
	const licenseNotices = (
		[
			["TPTD", profile?.tptdValidUntil],
			["UEFA", profile?.uefaValidUntil],
		] as const
	).flatMap(([type, validUntil]) => {
		const status = licenseStatus(validUntil);
		return status && validUntil ? [{ type, status, validUntil }] : [];
	});
	const athletes = teams.reduce((total, team) => total + team.athleteCount, 0);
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
			<header>
				<h1 className="font-heading text-2xl font-semibold text-on-surface">
					{t("coach.dashboard.welcome")}
					{user?.name ? `, ${user.name}` : ""}
				</h1>
				<p className="mt-1 text-sm text-text-light">{t("coach.dashboard.subtitle")}</p>
			</header>

			{licenseNotices.map(({ type, status, validUntil }) => (
				<Alert
					key={type}
					tone={status === "expired" ? "danger" : "warning"}
					action={
						<Link to="/treinador/perfil" className="font-semibold underline">
							{t("coach.dashboard.updateLicense")}
						</Link>
					}
				>
					{t(
						status === "expired"
							? "coach.dashboard.licenseExpired"
							: "coach.dashboard.licenseExpiring",
						{ type, date: formatDate(validUntil) },
					)}
				</Alert>
			))}
			{notACoach && <NotACoachNotice />}
			{error && <Alert>{error}</Alert>}
			{loading && <p className="text-sm text-text-light">{t("coach.myTeams.loading")}</p>}

			{!loading && !error && !notACoach && (
				<>
					<div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
						<StatCard
							label={t("coach.dashboard.teamsStat")}
							value={String(teams.length)}
							to="/treinador/equipas"
						/>
						<StatCard
							label={t("coach.dashboard.athletesStat")}
							value={String(athletes)}
							to="/treinador/atletas"
						/>
					</div>

					<CoachTodos todos={todos} error={todoError} />

					<section aria-labelledby="coach-teams-heading">
						<div className="mb-3 flex items-center justify-between">
							<h2 id="coach-teams-heading" className="text-lg font-semibold text-on-surface">
								{t("coach.myTeams.title")}
							</h2>
							<Link
								to="/treinador/equipas"
								className="text-sm font-medium text-primary hover:underline"
							>
								{t("coach.dashboard.allTeams")}
							</Link>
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
