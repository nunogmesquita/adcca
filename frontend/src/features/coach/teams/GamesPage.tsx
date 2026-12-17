import { useState } from "react";
import { Link } from "react-router";
import { createEvent, type TeamEventInput } from "@/api/coachCalendar";
import { Alert, CreateButton, EmptyState, LoadingState } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { CLUB_NAME } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { lisbonParts } from "../calendar/calendarDates";
import { defaultCompetitionId } from "../competitions";
import { CompetitionsSection } from "../components/CompetitionsSection";
import { EventDialog } from "../components/EventDialog";
import { GameCard } from "../components/GameCard";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** The team's games, next ones first and played ones below, newest first. */
export function GamesPage() {
	const { teamId, competitions, reloadCompetitions } = useTeamContext();
	const features = useTeamFeatures();
	const { calendar, loading, error, reload } = useTeamCalendar(teamId);
	const [adding, setAdding] = useState(false);
	const readOnly = useReadOnly();

	if (loading) return <LoadingState />;
	if (error || !calendar) return <Alert>{error ?? t("coach.calendar.errorLoad")}</Alert>;

	const today = todayIso();
	const games = calendar.events.filter((e) => e.type === "GAME" && e.game);
	const upcoming = games.filter((e) => lisbonParts(e.startsAt).date >= today);
	const played = games.filter((e) => lisbonParts(e.startsAt).date < today).reverse();

	const save = async (input: TeamEventInput) => {
		await createEvent(teamId, input);
		setAdding(false);
		await reload();
		void reloadCompetitions?.();
	};

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2 className="text-lg font-semibold text-on-surface">{t("coach.games.title")}</h2>
				<div className="flex flex-wrap items-center gap-3">
					<Link to="/treinador/clubes" className="text-sm font-medium text-primary hover:underline">
						{t("games.clubs.title")}
					</Link>
					{!readOnly && (
						<CreateButton label={t("coach.games.add")} onClick={() => setAdding(true)} />
					)}
				</div>
			</div>

			{competitions && (
				<CompetitionsSection
					teamId={teamId}
					competitions={competitions}
					setScores={features.setScores}
					onChange={async () => {
						await reloadCompetitions?.();
						// A renamed entry renames its games.
						await reload();
					}}
				/>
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
					defaults={{
						date: today,
						location: null,
						competitionId: defaultCompetitionId(competitions ?? [], games),
						type: "GAME",
					}}
					onSave={save}
					onClose={() => setAdding(false)}
					liveGame={features.liveGame}
					setScores={features.setScores}
					competitions={competitions}
				/>
			)}
		</div>
	);
}
