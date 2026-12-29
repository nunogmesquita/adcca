import { fetchCoachTeams } from "@/api/coaches";
import { ResponsiveTable } from "@/components/table/ResponsiveTable";
import { EmptyState, LoadError, LoadingState } from "@/components/ui";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { staffFunctionLabel } from "@/features/coach/functions/staffFunctionLabel";
import { useAsync } from "@/hooks/useAsync";
import { useSeasonSelection } from "@/hooks/useSeasonSelection";
import { t } from "@/i18n";

interface CoachTeamsSectionProps {
	coachId: string;
}

/** The teams the person is on in a season (the active one to start with), and their role in each. */
export function CoachTeamsSection({ coachId }: Readonly<CoachTeamsSectionProps>) {
	const season = useSeasonSelection();
	const { selectedSeason } = season;
	const { data: teams, status } = useAsync(
		() => fetchCoachTeams(coachId, selectedSeason || undefined),
		[coachId, selectedSeason],
	);

	return (
		<div className="space-y-3">
			<SeasonSelector season={season} />
			{status === "error" && <LoadError message={t("admin.coaches.teams.errorLoading")} />}
			{status === "loading" && <LoadingState />}
			{teams?.length === 0 && (
				<EmptyState variant="card" message={t("admin.coaches.teams.empty")} />
			)}
			{teams && teams.length > 0 && (
				<ResponsiveTable
					rows={teams}
					rowKey={(team) => team.id}
					columns={[
						{
							key: "team",
							label: t("admin.coaches.teams.team"),
							card: "title",
							render: (team) => (
								<span className="font-medium text-on-surface">
									{team.name} <span className="font-normal text-text-light">({team.sport})</span>
								</span>
							),
						},
						{
							key: "level",
							label: t("admin.coaches.teams.level"),
							card: "subtitle",
							render: (team) => team.level,
						},
						{
							key: "role",
							label: t("admin.coaches.teams.role"),
							card: "meta",
							render: (team) => team.functions.map(staffFunctionLabel).join(", ") || "—",
						},
					]}
				/>
			)}
		</div>
	);
}
