import { Link } from "react-router";
import type { LastGame, NextGame, TeamGamesOverview } from "@/api/coachDashboard";
import { CLUB_NAME } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "./CalendarAgenda";
import { ScoreBadge } from "./ScoreBadge";

/** "ADCCA vs Rivais" with the home side first. */
const fixture = (game: { homeAway: "HOME" | "AWAY"; opponent: string }) =>
	game.homeAway === "HOME"
		? `${CLUB_NAME} vs ${game.opponent}`
		: `${game.opponent} vs ${CLUB_NAME}`;

const competitionLine = (game: { competition: string | null; round: string | null }) =>
	[game.competition, game.round].filter(Boolean).join(" · ");

function scoreOf(game: LastGame): { line: string; result: "win" | "draw" | "loss" } | null {
	const { goalsFor: ours, goalsAgainst: theirs } = game;
	if (ours == null || theirs == null) return null;
	const line = game.homeAway === "HOME" ? `${ours} – ${theirs}` : `${theirs} – ${ours}`;
	return { line, result: ours === theirs ? "draw" : ours > theirs ? "win" : "loss" };
}

const CARD = "flex flex-col gap-3 rounded-xl border border-border bg-surface p-4";
const LABEL = "text-xs font-semibold uppercase tracking-wide text-text-light";
const ACTION = "text-sm font-medium text-primary hover:underline";

/** One team's last result (or the game being played) beside its next game, for Início. */
export function TeamGamesCards({ team }: Readonly<{ team: TeamGamesOverview }>) {
	const base = `/treinador/equipas/${team.teamId}/jogos`;
	return (
		<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
			<LastGameCard game={team.last} teamName={team.teamName} base={base} />
			<NextGameCard game={team.next} teamName={team.teamName} base={base} />
		</div>
	);
}

function LastGameCard({
	game,
	teamName,
	base,
}: Readonly<{ game: LastGame | null; teamName: string; base: string }>) {
	const score = game ? scoreOf(game) : null;
	return (
		<article className={CARD} aria-label={`${t("coach.dashboard.lastGame")}, ${teamName}`}>
			<header className="flex items-center justify-between gap-2">
				<span className={LABEL}>
					{game?.inProgress ? t("coach.result.inProgress") : t("coach.dashboard.lastGame")}
				</span>
				<span className="truncate text-sm text-text-light">{teamName}</span>
			</header>
			{!game ? (
				<p className="text-sm text-text-light">{t("coach.dashboard.noGameYet")}</p>
			) : (
				<>
					<div className="flex items-center gap-4">
						{score ? (
							<ScoreBadge score={score.line} result={score.result} />
						) : (
							<span className="shrink-0 whitespace-nowrap text-sm text-text-light">
								{t("coach.games.noResult")}
							</span>
						)}
						<div className="min-w-0">
							<p className="truncate text-base font-semibold text-on-surface">{fixture(game)}</p>
							<p className="truncate text-sm text-text-light">
								{[dayTitle(lisbonParts(game.startsAt).date), competitionLine(game)]
									.filter(Boolean)
									.join(" · ")}
							</p>
						</div>
					</div>
					{game.resultSource === "LIVE" && !game.inProgress && (
						<p className="text-xs text-text-light">{t("coach.result.fromLive")}</p>
					)}
					<div className="flex flex-wrap gap-x-4 gap-y-1">
						<Link
							className={ACTION}
							to={`${base}/${game.eventId}/${game.inProgress ? "ao-vivo" : "estatisticas"}`}
						>
							{game.inProgress ? t("coach.dashboard.followLive") : t("coach.dashboard.gameStats")}
						</Link>
						{game.effortsToFill > 0 && !game.inProgress && (
							<Link className={ACTION} to={`${base}/${game.eventId}/esforco`}>
								{t("coach.dashboard.fillEffort", { count: String(game.effortsToFill) })}
							</Link>
						)}
					</div>
				</>
			)}
		</article>
	);
}

function NextGameCard({
	game,
	teamName,
	base,
}: Readonly<{ game: NextGame | null; teamName: string; base: string }>) {
	const when = game ? lisbonParts(game.startsAt) : null;
	return (
		<article className={CARD} aria-label={`${t("coach.dashboard.nextGame")}, ${teamName}`}>
			<header className="flex items-center justify-between gap-2">
				<span className={LABEL}>{t("coach.dashboard.nextGame")}</span>
				<span className="truncate text-sm text-text-light">{teamName}</span>
			</header>
			{!game || !when ? (
				<p className="text-sm text-text-light">{t("coach.dashboard.noNextGame")}</p>
			) : (
				<>
					<div className="min-w-0">
						<p className="truncate text-base font-semibold text-on-surface">{fixture(game)}</p>
						<p className="text-sm text-text-light first-letter:uppercase">
							{[
								`${dayTitle(when.date)}, ${when.time}`,
								t(game.homeAway === "HOME" ? "coach.dashboard.home" : "coach.dashboard.away"),
								competitionLine(game),
							]
								.filter(Boolean)
								.join(" · ")}
						</p>
					</div>
					<p className="flex justify-between gap-2 text-sm">
						<span>{t("coach.dashboard.callUp")}</span>
						{game.calledUp > 0 ? (
							<span className="font-medium text-status-success-text">
								{t("coach.dashboard.calledUp", { count: String(game.calledUp) })}
							</span>
						) : (
							<span className="font-medium text-status-warning-text">
								{t("coach.dashboard.toDo")}
							</span>
						)}
					</p>
					<div className="flex flex-wrap gap-x-4 gap-y-1">
						<Link className={ACTION} to={`${base}/${game.eventId}/convocatoria`}>
							{game.calledUp > 0 ? t("coach.dashboard.seeCallUp") : t("coach.dashboard.makeCallUp")}
						</Link>
					</div>
				</>
			)}
		</article>
	);
}
