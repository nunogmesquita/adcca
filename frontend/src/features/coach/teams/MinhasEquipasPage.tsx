import { fetchMyTeams, fetchOtherTeams } from "@/api/coachTeams";
import { Alert, EmptyState, LoadingState, PageHeader } from "@/components/ui";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { useAsync } from "@/hooks/useAsync";
import { useRememberedSeasonSelection } from "@/hooks/useRememberedSeasonSelection";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { NotACoachNotice } from "../components/NotACoachNotice";
import { TeamCard } from "../components/TeamCard";
import { isNotACoach } from "../hooks/useActiveSeasonTeams";

export function MinhasEquipasPage() {
	const season = useRememberedSeasonSelection("minhas-equipas");
	const { seasons, selectedSeason } = season;
	const mine = useAsync(() => fetchMyTeams(selectedSeason), [selectedSeason], !!selectedSeason);
	// Other coaches' teams of the same sports, which the coach reads only; none if they fail to load.
	const others = useAsync(
		() => fetchOtherTeams(selectedSeason),
		[selectedSeason],
		!!selectedSeason,
	);
	const loading = !!selectedSeason && mine.status === "loading";

	return (
		<div>
			<PageHeader
				title={t("coach.myTeams.title")}
				subtitle={t("coach.myTeams.subtitle")}
				titleAside={seasons.length > 0 && <SeasonSelector season={season} />}
			/>

			{mine.status === "error" &&
				(isNotACoach(mine.error) ? (
					<div className="mt-4">
						<NotACoachNotice />
					</div>
				) : (
					<Alert className="mt-4">{errorMessage(mine.error, t("coach.myTeams.errorLoad"))}</Alert>
				))}

			{loading && <LoadingState className="mt-6" />}

			{mine.data?.length === 0 && (
				<EmptyState variant="card" message={t("coach.myTeams.noTeams")} className="mt-8" />
			)}

			{mine.data && mine.data.length > 0 && (
				<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
					{mine.data.map((team) => (
						<TeamCard key={team.id} team={team} />
					))}
				</div>
			)}

			{!loading && others.data && others.data.length > 0 && (
				<section className="mt-10" aria-labelledby="other-teams">
					<h2 id="other-teams" className="text-base font-semibold text-on-surface">
						{t("coach.myTeams.others")}
					</h2>
					<p className="mt-1 text-sm text-text-light">{t("coach.myTeams.othersSubtitle")}</p>
					<div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
						{others.data.map((team) => (
							<TeamCard key={team.id} team={team} readOnly />
						))}
					</div>
				</section>
			)}
		</div>
	);
}
