import { useEffect, useState } from "react";
import { fetchMyTeams, type MyTeam } from "@/api/coachTeams";
import { Alert, EmptyState } from "@/components/ui";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useSeasonSelection } from "@/features/admin/shared/useSeasonSelection";
import { t } from "@/i18n";
import { NotACoachNotice } from "../components/NotACoachNotice";
import { TeamCard } from "../components/TeamCard";
import { isNotACoach } from "../hooks/useActiveSeasonTeams";

export function MinhasEquipasPage() {
	const { seasons, selectedSeason, setSelectedSeason } = useSeasonSelection();
	const [teams, setTeams] = useState<MyTeam[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notACoach, setNotACoach] = useState(false);

	useEffect(() => {
		if (!selectedSeason) return;
		let cancelled = false;
		setLoading(true);
		setError(null);
		setNotACoach(false);
		fetchMyTeams(selectedSeason)
			.then((data) => {
				if (!cancelled) setTeams(data);
			})
			.catch((err) => {
				if (cancelled) return;
				setTeams([]);
				if (isNotACoach(err)) setNotACoach(true);
				else setError(err instanceof Error ? err.message : t("coach.myTeams.errorLoad"));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [selectedSeason]);

	return (
		<div>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-on-surface">
						{t("coach.myTeams.title")}
					</h1>
					<p className="mt-1 text-sm text-text-light">{t("coach.myTeams.subtitle")}</p>
				</div>
				{seasons.length > 0 && (
					<div className="flex items-center gap-2">
						<span className="text-xs text-text-light">{t("coach.myTeams.seasonLabel")}</span>
						<SeasonSelector
							seasons={seasons}
							selected={selectedSeason}
							onSelect={setSelectedSeason}
						/>
					</div>
				)}
			</div>

			{notACoach && (
				<div className="mt-4">
					<NotACoachNotice />
				</div>
			)}
			{error && <Alert className="mt-4">{error}</Alert>}

			{loading && <p className="mt-6 text-sm text-text-light">{t("coach.myTeams.loading")}</p>}

			{!loading && !error && !notACoach && selectedSeason && teams.length === 0 && (
				<EmptyState variant="card" message={t("coach.myTeams.noTeams")} className="mt-8" />
			)}

			{!loading && teams.length > 0 && (
				<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
					{teams.map((team) => (
						<TeamCard key={team.id} team={team} />
					))}
				</div>
			)}
		</div>
	);
}
