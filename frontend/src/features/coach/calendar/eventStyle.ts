import type { GameDetails, TeamEvent, TeamEventType } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { hourText, lisbonParts } from "./calendarDates";

/** Colours per kind of event, from the status tokens so they read in light and dark mode. */
export const EVENT_CLASSES: Record<TeamEventType, string> = {
	TRAINING: "bg-plan-training-bg text-plan-training-text",
	GAME: "bg-primary text-white",
	GAME_ANALYSIS: "bg-plan-analysis-bg text-plan-analysis-text",
	MEETING_ATHLETES: "bg-status-warning-bg text-status-warning-text",
	MEETING_PARENTS: "bg-plan-parents-bg text-plan-parents-text",
	PHYSICAL_TEST: "bg-status-success-bg text-status-success-text",
	TOURNAMENT: "bg-primary-dark text-white",
	OTHER: "bg-plan-other-bg text-plan-other-text",
};

/** A training unit that is complete: its plan has exercises. */
export const UT_DONE_CLASSES = "bg-status-success-bg text-status-success-text";

/** A training unit whose plan still has no exercises. */
export const UT_DRAFT_CLASSES = "bg-surface text-on-surface ring-1 ring-inset ring-border";

/** An event's colours: a training is green once its plan has an exercise and white until then. */
export function eventClasses(event: Pick<TeamEvent, "type" | "planSaved">): string {
	if (event.type !== "TRAINING") return EVENT_CLASSES[event.type];
	return event.planSaved ? UT_DONE_CLASSES : UT_DRAFT_CLASSES;
}

/** Days the team doesn't train, on every planning sheet. */
export const PAUSE_CLASSES = "bg-status-neutral-bg text-status-neutral-text";

/** National holidays: nobody trains, so they stand out from a team's own pauses. */
export const HOLIDAY_CLASSES = "bg-plan-holiday-bg text-plan-holiday-text";

/** "ADCCA x GD Vilar", with the home team first. */
export function gameTitle(game: Pick<GameDetails, "homeAway" | "opponent">): string {
	return game.homeAway === "HOME" ? `ADCCA x ${game.opponent}` : `${game.opponent} x ADCCA`;
}

/** "Iniciados A vs CD Monte": our team first at home, second away. */
export function gameMatchup(
	teamName: string,
	game: Pick<GameDetails, "homeAway" | "opponent">,
): string {
	const [home, away] =
		game.homeAway === "HOME" ? [teamName, game.opponent] : [game.opponent, teamName];
	return t("coach.games.matchup", { home, away });
}

export interface GameResult {
	readonly outcome: "win" | "draw" | "loss";
	/** "V 4-2": the outcome's letter and our goals first. */
	readonly score: string;
	readonly opponent: string;
}

const OUTCOME_LETTER = { win: "V", draw: "E", loss: "D" } as const;

/** A finished game's outcome and score, from our side; null while it has no result. */
export function gameResult(event: TeamEvent): GameResult | null {
	const goalsFor = event.game?.result.goalsFor;
	const goalsAgainst = event.game?.result.goalsAgainst;
	if (goalsFor == null || goalsAgainst == null) return null;
	let outcome: GameResult["outcome"] = "draw";
	if (goalsFor > goalsAgainst) outcome = "win";
	else if (goalsFor < goalsAgainst) outcome = "loss";
	return {
		outcome,
		score: `${OUTCOME_LETTER[outcome]} ${goalsFor}-${goalsAgainst}`,
		opponent: event.game?.opponent ?? "",
	};
}

/** "V 4-2, CD Monte", from a finished game. */
export function gameResultLine(event: TeamEvent): string | null {
	const result = gameResult(event);
	return result && `${result.score}, ${result.opponent}`;
}

/**
 * What a list says of a game besides the matchup: the competition and its round ("Campeonato
 * Distrital · 4ª J."), or that it is a friendly, then the score once it is played.
 */
export function gameDetails(game: GameDetails): string[] {
	const round = game.round?.trim();
	const roundLabel =
		round && /^\d+$/.test(round) ? t("coach.yearPlan.hint.round", { round }) : round || null;
	const competition = game.official
		? [game.competition, roundLabel].filter(Boolean).join(" · ")
		: t("coach.yearPlan.hint.friendly");
	const { goalsFor, goalsAgainst } = game.result;
	const score =
		goalsFor != null && goalsAgainst != null
			? game.homeAway === "HOME"
				? `${goalsFor}-${goalsAgainst}`
				: `${goalsAgainst}-${goalsFor}`
			: null;
	return [competition, score].filter((part): part is string => Boolean(part));
}

export function eventTypeLabel(type: TeamEventType): string {
	return t(`coach.calendar.type.${type}`);
}

/** What an event is called on the calendar: "UT 7", its title, or its kind. */
export function eventLabel(event: TeamEvent): string {
	if (event.type === "TRAINING" && event.utNumber != null) {
		const ut = t("coach.calendar.utLabel", { number: String(event.utNumber) });
		return event.title ? `${ut} · ${event.title}` : ut;
	}
	return event.title || eventTypeLabel(event.type);
}

/** What names an event in a list: a game's teams, or else its label. */
export function eventTitle(event: TeamEvent): string {
	return event.type === "GAME" && event.game ? gameTitle(event.game) : eventLabel(event);
}

/** When an event starts, "18h30". */
export function startHour(event: Pick<TeamEvent, "startsAt">): string {
	return hourText(lisbonParts(event.startsAt).time);
}
