import { useState } from "react";
import { Link } from "react-router";
import { createEvent, type TeamEventInput } from "@/api/coachCalendar";
import { Alert, CreateButton, EmptyState, LoadingState } from "@/components/ui";
import { CLUB_NAME } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { lisbonParts } from "../calendar/calendarDates";
import { EventDialog } from "../components/EventDialog";
import { GameCard } from "../components/GameCard";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** The team's games, next ones first and played ones below, newest first. */
export function GamesPage() {
	const { teamId, competition: teamCompetition } = useTeamContext();
	const features = useTeamFeatures();
	const { calendar, loading, error, reload } = useTeamCalendar(teamId);
	const [adding, setAdding] = useState(false);

	if (loading) return <LoadingState />;
	if (error || !calendar) return <Alert>{error ?? t("coach.calendar.errorLoad")}</Alert>;

	const today = todayIso();
	const games = calendar.events.filter((e) => e.type === "GAME" && e.game);
	const upcoming = games.filter((e) => lisbonParts(e.startsAt).date >= today);
	const played = games.filter((e) => lisbonParts(e.startsAt).date < today).reverse();
	const competition = games.find((e) => e.game?.competition)?.game?.competition ?? null;

	const save = async (input: TeamEventInput) => {
		await createEvent(teamId, input);
		setAdding(false);
		await reload();
	};

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2 className="text-lg font-semibold text-on-surface">{t("coach.games.title")}</h2>
				<div className="flex flex-wrap items-center gap-3">
					<Link to="/treinador/clubes" className="text-sm font-medium text-primary hover:underline">
						{t("games.clubs.title")}
					</Link>
					<CreateButton label={t("coach.games.add")} onClick={() => setAdding(true)} />
				</div>
			</div>

			{teamCompetition && (
				<p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-on-surface">
					<span className="font-semibold">
						{teamCompetition.competitionName}
						{teamCompetition.serie != null &&
							` · ${t("coach.competition.serie")} ${teamCompetition.serie}`}
					</span>
					{teamCompetition.resultsUrl && (
						<a
							href={teamCompetition.resultsUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="font-medium text-primary hover:underline"
						>
							{t("coach.competition.officialResults")}
						</a>
					)}
				</p>
			)}

			{games.length === 0 && <EmptyState variant="card" message={t("coach.games.empty")} />}

			{[
				{ title: t("coach.games.upcoming"), list: upcoming },
				{ title: t("coach.games.played"), list: played },
			]
				.filter((group) => group.list.length > 0)
				.map((group) => (
					<section key={group.title} aria-label={group.title} className="space-y-3">
						<h3 className="text-sm font-semibold text-text-light">{group.title}</h3>
						<ul className="space-y-3">
							{group.list.map((event) => (
								<li key={event.id}>
									<GameCard event={event} to={event.id} teamName={CLUB_NAME} />
								</li>
							))}
						</ul>
					</section>
				))}

			{adding && (
				<EventDialog
					event={null}
					defaults={{ date: today, location: null, competition, type: "GAME" }}
					onSave={save}
					onClose={() => setAdding(false)}
					liveGame={features.liveGame}
					setScores={features.setScores}
					competition={teamCompetition}
				/>
			)}
		</div>
	);
}
