import { useSearchParams } from "react-router";
import { Tabs } from "@/components/ui/Tabs";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useRememberedSeasonSelection } from "@/features/admin/shared/useRememberedSeasonSelection";
import { ClubsManager } from "@/features/games/components/ClubsManager";
import { t } from "@/i18n";
import { SeasonGames } from "./components/SeasonGames";
import { WeekGames } from "./components/WeekGames";

type View = "semana" | "epoca" | "clubes";

/**
 * The club's games: every team's week for typing scores, one team's season for marking jornadas,
 * and the opponent clubs list. The view and team live in the address, so a team card can link here.
 */
export function AdminGamesPage() {
	const { seasons, selectedSeason, setSelectedSeason } = useRememberedSeasonSelection("jogos");
	const [params, setParams] = useSearchParams();
	const teamId = params.get("team") ?? "";
	const view = (params.get("vista") as View | null) ?? (teamId ? "epoca" : "semana");

	const go = (next: { vista?: View; team?: string }) => {
		const query = new URLSearchParams();
		// The season stays in the address across tabs.
		const season = params.get("epoca");
		if (season) query.set("epoca", season);
		query.set("vista", next.vista ?? view);
		const team = next.team ?? teamId;
		if (team) query.set("team", team);
		setParams(query, { replace: true });
	};

	return (
		<AdminListPage
			title={t("games.admin.title")}
			subtitle={t("games.admin.subtitle")}
			seasonSelector={
				<SeasonSelector seasons={seasons} selected={selectedSeason} onSelect={setSelectedSeason} />
			}
			readOnly
		>
			<Tabs<View>
				tabs={[
					{ id: "semana", label: t("games.admin.tabs.week") },
					{ id: "epoca", label: t("games.admin.tabs.season") },
					{ id: "clubes", label: t("games.admin.tabs.clubs") },
				]}
				value={view}
				onChange={(vista) => go({ vista })}
				label={t("games.admin.title")}
				idPrefix="admin-games"
			>
				<div className="pt-6">
					{view === "semana" && <WeekGames key={selectedSeason} season={selectedSeason} />}
					{view === "epoca" && (
						<SeasonGames
							season={selectedSeason}
							teamId={teamId}
							onTeam={(team) => go({ vista: "epoca", team })}
						/>
					)}
					{view === "clubes" && <ClubsManager />}
				</div>
			</Tabs>
		</AdminListPage>
	);
}
