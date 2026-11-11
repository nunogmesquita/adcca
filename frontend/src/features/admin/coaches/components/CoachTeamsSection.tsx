import { useEffect, useState } from "react";
import { type CoachTeam, fetchCoachTeams } from "@/api/coaches";
import { EmptyState, LoadError, LoadingState } from "@/components/ui";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useSeasonSelection } from "@/features/admin/shared/useSeasonSelection";
import { staffFunctionLabel } from "@/features/coach/functions/staffFunctionLabel";
import { t } from "@/i18n";

interface CoachTeamsSectionProps {
	coachId: string;
}

/** The teams the person is on in a season (the active one to start with), and their role in each. */
export function CoachTeamsSection({ coachId }: Readonly<CoachTeamsSectionProps>) {
	const { seasons, selectedSeason, setSelectedSeason } = useSeasonSelection();
	const [teams, setTeams] = useState<CoachTeam[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		setTeams(null);
		setError(null);
		fetchCoachTeams(coachId, selectedSeason || undefined)
			.then((found) => {
				if (!cancelled) setTeams(found);
			})
			.catch(() => {
				if (!cancelled) setError(t("admin.coaches.teams.errorLoading"));
			});
		return () => {
			cancelled = true;
		};
	}, [coachId, selectedSeason]);

	return (
		<div className="space-y-3">
			<SeasonSelector seasons={seasons} selected={selectedSeason} onSelect={setSelectedSeason} />
			{error && <LoadError message={error} />}
			{!error && teams === null && <LoadingState />}
			{teams?.length === 0 && (
				<EmptyState variant="card" message={t("admin.coaches.teams.empty")} />
			)}
			{teams && teams.length > 0 && (
				<div className="overflow-x-auto">
					<table className="w-full text-start text-sm">
						<thead>
							<tr className="text-label text-on-surface-variant">
								<th className="py-2 text-start pr-4 font-medium">
									{t("admin.coaches.teams.team")}
								</th>
								<th className="py-2 text-start pr-4 font-medium">
									{t("admin.coaches.teams.level")}
								</th>
								<th className="py-2 text-start font-medium">{t("admin.coaches.teams.role")}</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{teams.map((team) => (
								<tr key={team.id}>
									<td className="py-2 pr-4 font-medium text-on-surface">
										{team.name} <span className="font-normal text-text-light">({team.sport})</span>
									</td>
									<td className="py-2 pr-4 text-on-surface">{team.level}</td>
									<td className="py-2 text-on-surface">
										{team.functions.map(staffFunctionLabel).join(", ") || "—"}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
