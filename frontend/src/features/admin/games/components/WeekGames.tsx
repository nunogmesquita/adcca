import { useState } from "react";
import { type AdminGame, fetchGamesBetween, updateGame } from "@/api/adminGames";
import { Button, EmptyState, LoadError, LoadingState } from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { addDays, lisbonParts, startOfWeek } from "@/features/coach/calendar/calendarDates";
import { scoreLine } from "@/features/coach/calendar/gameForm";
import { Matchup } from "@/features/games/components/Matchup";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { dayTitle, todayIso } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { gameInput } from "../gameInput";
import { clampWeek, defaultWeek, lacksResult, seasonWeeks } from "../weekGames";
import { AdminGameDialog } from "./AdminGameDialog";

const shortDay = (date: string) => {
	const [, m, d] = date.split("-");
	return `${d}/${m}`;
};

/**
 * Every team's games of one week, for typing the weekend's scores quickly. The weeks stay inside
 * the season; a season that is not running opens on its last week (or first, if it is yet to come).
 * Remount it (key) when the season changes, so the week starts over.
 */
export function WeekGames({ season }: { readonly season: string }) {
	const thisWeek = startOfWeek(todayIso());
	const [week, setWeek] = useState(() => clampWeek(defaultWeek(todayIso()), season));
	const weeks = seasonWeeks(season);
	const inSeason = clampWeek(thisWeek, season) === thisWeek;
	const games = useAsync(
		() => fetchGamesBetween(season, week, addDays(week, 6)),
		[season, week],
		season !== "",
	);
	const [editing, setEditing] = useState<AdminGame | null>(null);
	const now = Date.now();
	const list = games.data ?? [];
	const missing = list.filter((g) => lacksResult(g, now)).length;

	const arrow = (label: string, days: number, path: string, atEnd: boolean) => (
		<button
			type="button"
			aria-label={label}
			disabled={atEnd}
			onClick={() => setWeek(addDays(week, days))}
			className="grid size-11 place-items-center border border-border bg-surface text-on-surface hover:bg-surface-dim disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface"
		>
			<svg
				width="20"
				height="20"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2.2"
				aria-hidden="true"
			>
				<path d={path} />
			</svg>
		</button>
	);

	return (
		<section className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-2">
					{arrow(
						t("games.admin.week.previous"),
						-7,
						"M15 5l-7 7 7 7",
						weeks !== null && week <= weeks.first,
					)}
					<strong className="min-w-40 text-center text-base text-on-surface">
						{t("games.admin.week.range", { from: shortDay(week), to: shortDay(addDays(week, 6)) })}
					</strong>
					{arrow(
						t("games.admin.week.next"),
						7,
						"M9 5l7 7-7 7",
						weeks !== null && week >= weeks.last,
					)}
					{inSeason && (
						<Button
							variant="outline"
							disabled={week === thisWeek}
							onClick={() => setWeek(thisWeek)}
						>
							{t("games.admin.week.current")}
						</Button>
					)}
				</div>
				{missing > 0 && (
					<span className="text-sm text-text-light">
						{missing === 1
							? t("games.admin.week.missingOne")
							: t("games.admin.week.missing", { count: missing })}
					</span>
				)}
			</div>
			{games.status === "loading" && <LoadingState />}
			{games.status === "error" && (
				<LoadError
					message={errorMessage(games.error, t("common.loadError"))}
					onRetry={games.reload}
				/>
			)}
			{games.status === "ready" && list.length === 0 && (
				<EmptyState message={t("games.admin.week.empty")} />
			)}
			{list.length > 0 && (
				<ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface md:grid md:grid-cols-[7rem_minmax(0,1fr)_minmax(0,1.3fr)_auto_auto] md:gap-x-4">
					{list.map((game) => (
						<WeekRow
							key={game.event.id}
							game={game}
							missing={lacksResult(game, now)}
							onEdit={() => setEditing(game)}
							onSaved={games.reload}
						/>
					))}
				</ul>
			)}
			{editing && (
				<AdminGameDialog
					team={{ id: editing.teamId, name: editing.teamName, sport: editing.sport }}
					game={editing}
					onChanged={games.reload}
					onClose={() => setEditing(null)}
				/>
			)}
		</section>
	);
}

interface WeekRowProps {
	readonly game: AdminGame;
	readonly missing: boolean;
	readonly onEdit: () => void;
	readonly onSaved: () => void;
}

/** One game: when, who, and its score typed in place (futsal) or through the dialog (volleyball sets). */
function WeekRow({ game, missing, onEdit, onSaved }: WeekRowProps) {
	const { event } = game;
	const details = event.game;
	const when = lisbonParts(event.startsAt);
	const volleyball = game.sport === "Voleibol";
	const home = details?.homeAway === "HOME";
	const ours = details?.result.goalsFor;
	const theirs = details?.result.goalsAgainst;
	// The inputs follow the order the game is written in: home side first.
	const [homeGoals, setHomeGoals] = useState(String((home ? ours : theirs) ?? ""));
	const [awayGoals, setAwayGoals] = useState(String((home ? theirs : ours) ?? ""));
	const score = useAction(t("coach.calendar.errorSave"));
	if (!details) return null;
	const homeName = home ? "ADCCA" : details.opponent;
	const awayName = home ? details.opponent : "ADCCA";
	const dirty =
		homeGoals !== String((home ? ours : theirs) ?? "") ||
		awayGoals !== String((home ? theirs : ours) ?? "");

	const saveScore = () =>
		score.run(async () => {
			await updateGame(
				game.teamId,
				event.id,
				gameInput(event, {
					goalsFor: home ? homeGoals : awayGoals,
					goalsAgainst: home ? awayGoals : homeGoals,
				}),
			);
			onSaved();
		});

	const scoreInput = (label: string, value: string, set: (v: string) => void) => (
		<input
			aria-label={`${t("games.admin.week.result")} ${label}`}
			inputMode="numeric"
			maxLength={3}
			value={value}
			onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
			className="form-input w-14 text-center"
		/>
	);

	return (
		// On a phone the score has a line of its own, which it fills, and Editar goes beside the team.
		// On wider screens the row sits on the list's columns (subgrid), so every sport lines up.
		<li className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:col-span-full md:grid-cols-subgrid">
			<span className="text-sm">
				<strong className="block first-letter:uppercase">
					{dayTitle(when.date).split(",")[0]}
				</strong>
				{event.timeTbd ? t("games.timeTbdShort") : when.time}
			</span>
			<span className="text-sm font-semibold text-on-surface">
				{game.sport}, {game.teamName}
			</span>
			<span className="col-span-full flex flex-wrap items-center gap-2 text-sm md:col-span-1">
				<Matchup game={details} />
				{details.status !== "SCHEDULED" && (
					<Badge variant="amber">{t(`games.status.${details.status}`)}</Badge>
				)}
				{missing && <Badge variant="amber">{t("games.admin.week.missingResult")}</Badge>}
			</span>
			<span className="col-span-full flex items-center gap-2 md:col-span-1">
				{volleyball ? (
					<Button size="sm" variant="outline" onClick={onEdit}>
						{scoreLine(details) ?? t("games.admin.week.sets")}
					</Button>
				) : (
					<>
						{scoreInput(homeName, homeGoals, setHomeGoals)}
						<span aria-hidden="true">–</span>
						{scoreInput(awayName, awayGoals, setAwayGoals)}
						{/* Always laid out, so the row does not jump when a score is typed. */}
						<Button
							size="sm"
							loading={score.busy}
							disabled={!dirty}
							aria-hidden={!dirty}
							tabIndex={dirty ? undefined : -1}
							className={dirty ? "" : "invisible"}
							onClick={() => void saveScore()}
						>
							{t("games.admin.week.saveScore")}
						</Button>
					</>
				)}
			</span>
			<Button
				size="sm"
				variant="outline"
				aria-label={t("games.admin.week.edit")}
				className="col-start-3 row-start-1 md:col-start-auto md:row-start-auto"
				onClick={onEdit}
			>
				{t("common.edit")}
			</Button>
			{score.error && (
				<p role="alert" className="col-span-full text-xs text-status-danger-text">
					{score.error}
				</p>
			)}
		</li>
	);
}
