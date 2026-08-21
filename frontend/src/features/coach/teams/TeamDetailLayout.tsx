import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useParams } from "react-router";
import { fetchTeamById } from "@/api/teams";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { TeamProvider, type TeamContextValue } from "./TeamContext";

const TABS = [
	{ path: "plantel", label: "Plantel" },
	{ path: "macrociclo", label: "Macrociclo" },
	{ path: "mesociclo", label: "Mesociclo" },
	{ path: "microciclo", label: "Microciclo" },
	{ path: "treinos", label: "Treinos" },
	{ path: "jogos", label: "Jogos" },
];

export function TeamDetailLayout() {
	const { teamId } = useParams<{ teamId: string }>();
	const [teamContext, setTeamContext] = useState<TeamContextValue | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!teamId) return;
		setLoading(true);
		fetchTeamById(teamId)
			.then((team) => {
				setTeamContext({
					teamId: team.id,
					teamName: team.name,
					sport: team.sport,
					level: team.level,
				});
			})
			.catch((err) => {
				setError(err instanceof Error ? err.message : "Erro ao carregar equipa");
			})
			.finally(() => setLoading(false));
	}, [teamId]);

	if (loading) {
		return <p className="text-sm text-text-light">A carregar...</p>;
	}

	if (error || !teamContext) {
		return (
			<div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
				{error ?? "Equipa não encontrada"}
			</div>
		);
	}

	return (
		<TeamProvider value={teamContext}>
			<div>
				{/* Breadcrumb */}
				<div className="flex items-center gap-2 text-sm">
					<Link
						to="/treinador/equipas"
						className="text-text-light hover:text-primary transition"
					>
						← Minhas Equipas
					</Link>
					<span className="text-text-light">/</span>
					<span className="font-medium text-gray-800">{teamContext.teamName}</span>
				</div>

				{/* Tab navigation */}
				<nav className="mt-4 flex gap-1 border-b border-border">
					{TABS.map((tab) => (
						<NavLink
							key={tab.path}
							to={tab.path}
							className={({ isActive }) =>
								`px-3 py-2 text-sm font-medium transition ${
									isActive
										? "border-b-2 border-primary text-primary"
										: "text-text-light hover:text-gray-800"
								}`
							}
						>
							{tab.label}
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
