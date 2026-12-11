import { useEffect, useState } from "react";
import { Link, Outlet, useNavigate, useParams } from "react-router";
import {
	deleteEvent,
	fetchAtStake,
	type TeamEvent,
	type TeamEventInput,
	updateEvent,
} from "@/api/coachCalendar";
import type { TeamFeatures } from "@/api/teams";
import { Alert, Badge, Button, Icon, LoadingState, NavTabs } from "@/components/ui";
import { CLUB_NAME } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { gameMatchup } from "../calendar/eventStyle";
import {
	type emptyGameForm,
	gameProblem,
	outcome,
	scoreLine,
	setsLine,
	toGameDetails,
	toGameForm,
} from "../calendar/gameForm";
import { competitionLabel, resultsLinkFor } from "../competitions";
import { dayTitle } from "../components/CalendarAgenda";
import { EventDialog } from "../components/EventDialog";
import { GameResultFields } from "../components/GameResultFields";
import { ScoreBadge } from "../components/ScoreBadge";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { OfflineReadyPanel } from "../live/components/OfflineReadyPanel";
import { liveStore } from "../live/liveQueue";
import { useGameSnapshot } from "../live/useGameSnapshot";
import type { GameOutletContext } from "./GameContext";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

type TabLabel =
	| "coach.games.tabCallUp"
	| "coach.games.tabGamePlan"
	| "coach.games.tabLive"
	| "coach.games.tabStats"
	| "coach.games.tabVideo"
	| "coach.games.tabEffort";

const TABS: { to: string; label: TabLabel; shows: (features: TeamFeatures) => boolean }[] = [
	{ to: "convocatoria", label: "coach.games.tabCallUp", shows: () => true },
	{ to: "plano-de-jogo", label: "coach.games.tabGamePlan", shows: (f) => f.playbook },
	{ to: "ao-vivo", label: "coach.games.tabLive", shows: (f) => f.liveGame },
	{ to: "estatisticas", label: "coach.games.tabStats", shows: (f) => f.liveGame },
	{ to: "video", label: "coach.games.tabVideo", shows: (f) => f.video },
	{ to: "esforco", label: "coach.games.tabEffort", shows: (f) => !f.liveGame },
];

/** One game: its header with the result, and a tab for each thing the coach does for it. */
export function GameLayout() {
	const team = useTeamContext();
	const features = useTeamFeatures();
	const { teamId } = team;
	const { eventId = "" } = useParams<{ eventId: string }>();
	const { calendar, loading, error, offline, reload } = useTeamCalendar(teamId);
	// With no connection the game comes from what this device saved. Undefined: still looking.
	const [saved, setSaved] = useState<TeamEvent | null | undefined>(undefined);
	const [form, setForm] = useState<ReturnType<typeof emptyGameForm> | null>(null);
	const [saving, setSaving] = useState(false);
	const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
	const [editingGame, setEditingGame] = useState(false);
	const navigate = useNavigate();

	useEffect(() => {
		if (!offline) return;
		void liveStore()
			.loadSnapshot(eventId)
			.then((snapshot) => setSaved(snapshot?.event ?? null));
	}, [offline, eventId]);

	const event =
		calendar?.events.find((e) => e.id === eventId && e.type === "GAME" && e.game) ??
		saved ??
		undefined;
	const readiness = useGameSnapshot(team, calendar ? event : undefined);

	if (loading || (offline && saved === undefined)) return <LoadingState />;
	if (!event?.game) return <Alert>{error ?? t("coach.team.notFound")}</Alert>;

	const game = event.game;
	const resultsLink = resultsLinkFor(team.competitions ?? [], game.competitionId);
	const when = lisbonParts(event.startsAt);
	const score = scoreLine(game);
	const result = outcome(game);
	const editing = form ?? toGameForm(game);
	const problem = gameProblem(editing, features.setScores);
	const sets = setsLine(game);

	const saveResult = async () => {
		if (problem) return;
		setSaving(true);
		setMessage(null);
		try {
			const input: TeamEventInput = {
				type: event.type,
				title: event.title,
				startsAt: event.startsAt,
				endsAt: event.endsAt,
				location: event.location,
				notes: event.notes,
				version: event.version,
				timeTbd: event.timeTbd,
				game: toGameDetails(editing, features.setScores),
			};
			await updateEvent(teamId, event.id, input);
			void team.reloadCompetitions?.();
			setForm(null);
			setMessage({ ok: true, text: t("coach.games.resultSaved") });
			await reload();
		} catch (err) {
			setMessage({
				ok: false,
				text: err instanceof Error ? err.message : t("coach.calendar.errorSave"),
			});
		} finally {
			setSaving(false);
		}
	};

	const sameDayGames = (calendar?.events ?? [])
		.filter((e) => e.type === "GAME" && e.game && e.id !== event.id)
		.filter((e) => lisbonParts(e.startsAt).date === when.date)
		.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
	const context: GameOutletContext = { event, reload, sameDayGames };

	return (
		<div className="space-y-5">
			<Link
				to=".."
				relative="path"
				className="inline-flex min-h-11 items-center gap-1 text-sm text-text-light transition hover:text-primary"
			>
				<Icon name="arrow_back" size={18} />
				{t("coach.games.back")}
			</Link>

			<header className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<h2 className="text-xl font-semibold text-on-surface">{gameMatchup(CLUB_NAME, game)}</h2>
					<p className="mt-1 text-sm text-text-light first-letter:uppercase">
						{dayTitle(when.date)} · {when.time}
						{game.venue && ` · ${game.venue}`}
					</p>
					<p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-light">
						<Badge variant="gray">
							{game.homeAway === "HOME" ? t("coach.games.home") : t("coach.games.away")}
						</Badge>
						{game.competition && (
							<span>{competitionLabel({ name: game.competition, phase: game.serie })}</span>
						)}
						{game.official && resultsLink && (
							<a
								href={resultsLink}
								target="_blank"
								rel="noopener noreferrer"
								className="font-medium text-primary hover:underline"
							>
								{t("coach.competition.officialResults")}
							</a>
						)}
						{!game.official && <Badge variant="navy">{t("coach.games.friendly")}</Badge>}
					</p>
				</div>
				<div className="flex flex-col items-end gap-2">
					{score && result && (
						<div className="text-right">
							<ScoreBadge score={score} result={result} size="lg" />
							{sets && <p className="mt-1 text-xs tabular-nums text-text-light">{sets}</p>}
						</div>
					)}
					{!offline && (
						<Button size="sm" variant="outline" onClick={() => setEditingGame(true)}>
							<Icon name="edit" size={18} />
							{t("coach.games.editGame")}
						</Button>
					)}
				</div>
			</header>

			{editingGame && (
				<EventDialog
					event={event}
					defaults={{ date: when.date, location: event.location }}
					liveGame={features.liveGame}
					setScores={features.setScores}
					competitions={team.competitions}
					onSave={async (input) => {
						await updateEvent(teamId, event.id, input);
						setForm(null);
						setEditingGame(false);
						await reload();
						void team.reloadCompetitions?.();
					}}
					onDelete={async () => {
						await deleteEvent(teamId, event.id);
						void team.reloadCompetitions?.();
						navigate("..", { relative: "path" });
					}}
					loadAtStake={() => fetchAtStake(teamId, event.id)}
					onClose={() => setEditingGame(false)}
				/>
			)}

			<details className="rounded-xl border border-border bg-surface">
				<summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-medium text-on-surface">
					{t("coach.games.result")}
				</summary>
				<div className="space-y-3 border-t border-border p-4">
					<GameResultFields value={editing} onChange={setForm} sets={features.setScores} />
					{problem === "sets" && (
						<p className="text-xs text-status-danger-text">{t("coach.games.setsProblem")}</p>
					)}
					{message && <Alert tone={message.ok ? "success" : "danger"}>{message.text}</Alert>}
					<Button
						onClick={saveResult}
						loading={saving}
						loadingText={t("common.saving")}
						disabled={saving || form === null || problem !== null}
					>
						{t("coach.games.resultSave")}
					</Button>
				</div>
			</details>

			{readiness.wanted && (
				<OfflineReadyPanel
					snapshot={readiness.snapshot}
					appSaved={readiness.appSaved}
					saving={readiness.saving}
					ready={readiness.ready}
					onRefresh={() => void readiness.refresh()}
				/>
			)}

			<NavTabs
				label={t("coach.games.sections")}
				tabs={TABS.filter((tab) => tab.shows(features)).map((tab) => ({
					to: tab.to,
					label: t(tab.label),
				}))}
			/>

			<Outlet context={context} />
		</div>
	);
}
