import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useParams } from "react-router";
import { fetchTeamById } from "@/api/teams";
import { Alert } from "@/components/ui";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { type TeamContextValue, TeamProvider } from "./TeamContext";

const TABS = [
	{ path: "plantel", key: "plantel" as const },
	{ path: "macrociclo", key: "macrociclo" as const },
	{ path: "mesociclo", key: "mesociclo" as const },
	{ path: "microciclo", key: "microciclo" as const },
	{ path: "treinos", key: "treinos" as const },
	{ path: "jogos", key: "jogos" as const },
];

export function TeamDetailLayout() {
	const { teamId } = useParams<{ teamId: string }>();
	const [teamContext, setTeamContext] = useState<TeamContextValue | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		setTeamContext(null);
		if (!teamId) {
			setError(t("coach.team.notFound"));
			setLoading(false);
			return;
		}
		setError(null);
		setLoading(true);
		fetchTeamById(teamId)
			.then((team) => {
				if (cancelled) return;
				setTeamContext({
					teamId: team.id,
					teamName: team.name,
					sport: team.sport,
					level: team.level,
				});
			})
			.catch((err) => {
				if (cancelled) return;
				setError(err instanceof Error ? err.message : t("coach.team.errorLoad"));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId]);

	if (loading) {
		return <p className="text-sm text-text-light">{t("common.loading")}</p>;
	}

	if (error || !teamContext) {
		return <Alert>{error ?? t("coach.team.notFound")}</Alert>;
	}

	return (
		<TeamProvider value={teamContext}>
			<div>
				{/* Breadcrumb */}
				<div className="flex items-center gap-2 text-sm">
					<Link to="/treinador/equipas" className="text-text-light hover:text-primary transition">
						{t("coach.team.backToTeams")}
					</Link>
					<span className="text-text-light">/</span>
					<span className="font-medium text-on-surface">{teamContext.teamName}</span>
				</div>

				{/* Tab navigation */}
				<nav className="mt-4 flex gap-1 overflow-x-auto whitespace-nowrap border-b border-border">
					{TABS.map((tab) => (
						<NavLink
							key={tab.path}
							to={tab.path}
							className={({ isActive }) =>
								`px-3 py-2 text-sm font-medium transition ${
									isActive
										? "border-b-2 border-primary text-primary"
										: "text-text-light hover:text-on-surface"
								}`
							}
						>
							{t(`coach.team.${tab.key}`)}
						</NavLink>
					))}
				</nav>

				{/* Content — override ReadOnly to false for coach-owned team pages */}
				<div className="mt-6">
					<ReadOnlyProvider readOnly={false}>
						<Outlet />
					</ReadOnlyProvider>
				</div>
			</div>
		</TeamProvider>
	);
}
