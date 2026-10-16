import { useState } from "react";
import { Link, NavLink, Outlet, useParams } from "react-router";
import { type TeamEventInput, updateEvent } from "@/api/coachCalendar";
import { Alert, Badge, Button } from "@/components/ui";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import {
	type emptyGameForm,
	gameProblem,
	outcome,
	scoreLine,
	toGameDetails,
	toGameForm,
} from "../calendar/gameForm";
import { dayTitle } from "../components/CalendarAgenda";
import { GameResultFields } from "../components/GameResultFields";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import type { GameOutletContext } from "./GameContext";
import { useTeamContext } from "./TeamContext";

const TABS = [
	{ to: "convocatoria", label: "coach.games.tabCallUp" },
	{ to: "funcoes", label: "coach.games.tabFunctions" },
	{ to: "ao-vivo", label: "coach.games.tabLive" },
	{ to: "estatisticas", label: "coach.games.tabStats" },
] as const;

const OUTCOME_VARIANT = { win: "green", draw: "amber", loss: "red" } as const;

/** One game: its header with the result, and a tab for each thing the coach does for it. */
export function GameLayout() {
	const { teamId } = useTeamContext();
	const { eventId = "" } = useParams<{ eventId: string }>();
	const { calendar, loading, error, reload } = useTeamCalendar(teamId);
	const [form, setForm] = useState<ReturnType<typeof emptyGameForm> | null>(null);
	const [saving, setSaving] = useState(false);
	const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

	if (loading) return <p className="text-sm text-text-light">{t("coach.games.loading")}</p>;
	const event = calendar?.events.find((e) => e.id === eventId && e.type === "GAME" && e.game);
	if (error || !calendar || !event?.game) return <Alert>{error ?? t("coach.team.notFound")}</Alert>;

	const game = event.game;
	const when = lisbonParts(event.startsAt);
	const score = scoreLine(game);
	const result = outcome(game);
	const editing = form ?? toGameForm(game);
	const problem = gameProblem(editing);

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
				game: toGameDetails(editing),
			};
			await updateEvent(teamId, event.id, input);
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

	const context: GameOutletContext = { event, reload };

	return (
		<div className="space-y-5">
			<Link
				to=".."
				relative="path"
				className="inline-flex min-h-11 items-center gap-1 text-sm text-text-light transition hover:text-primary"
			>
				<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
					arrow_back
				</span>
				{t("coach.games.back")}
			</Link>

			<header className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<h2 className="text-xl font-semibold text-on-surface">
						{t("coach.games.vs", { opponent: game.opponent })}
					</h2>
					<p className="mt-1 text-sm text-text-light first-letter:uppercase">
						{dayTitle(when.date)} · {when.time}
						{game.venue && ` · ${game.venue}`}
					</p>
					<p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-light">
						<Badge variant="gray">
							{game.homeAway === "HOME" ? t("coach.games.home") : t("coach.games.away")}
						</Badge>
						{game.competition && <span>{game.competition}</span>}
						{!game.official && <Badge variant="purple">{t("coach.games.friendly")}</Badge>}
					</p>
				</div>
				{score && result && (
					<Badge variant={OUTCOME_VARIANT[result]} className="font-display text-2xl">
						{score}
					</Badge>
				)}
			</header>

			<details className="rounded-xl border border-border bg-surface">
				<summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-medium text-on-surface">
					{t("coach.games.result")}
				</summary>
				<div className="space-y-3 border-t border-border p-4">
					<GameResultFields value={editing} onChange={setForm} />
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

			<nav
				aria-label={t("coach.games.sections")}
				className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-border"
			>
				{TABS.map((tab) => (
					<NavLink
						key={tab.to}
						to={tab.to}
						className={({ isActive }) =>
							`inline-flex min-h-11 items-center px-4 text-sm font-medium transition ${isActive ? "border-b-2 border-primary text-primary" : "text-text-light hover:text-on-surface"}`
						}
					>
						{t(tab.label)}
					</NavLink>
				))}
			</nav>

			<Outlet context={context} />
		</div>
	);
}
