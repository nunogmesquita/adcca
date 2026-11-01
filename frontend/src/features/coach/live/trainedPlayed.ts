import type { TrainedMinutes } from "@/api/coachAnalysis";
import type { SeasonGameLog } from "@/api/coachGameExtras";

/** The moments a goal against can be read against, as the Referencial names them. */
export const DEFENDING_MOMENTS = [
	"ORGANIZACAO_DEFENSIVA",
	"TRANSICAO_ATAQUE_DEFESA",
	"ESQUEMAS_TATICOS",
	"SITUACOES_ESPECIAIS",
] as const;
export type DefendingMoment = (typeof DEFENDING_MOMENTS)[number];

const MOMENT_OF_ORIGIN: Readonly<Record<string, DefendingMoment>> = {
	JOGADA: "ORGANIZACAO_DEFENSIVA",
	CONTRA_ATAQUE: "TRANSICAO_ATAQUE_DEFESA",
	TRANSICAO: "TRANSICAO_ATAQUE_DEFESA",
	BOLA_PARADA: "ESQUEMAS_TATICOS",
	PENALTI: "ESQUEMAS_TATICOS",
	CINCO_X_QUATRO: "SITUACOES_ESPECIAIS",
};

export interface MomentRow {
	moment: DefendingMoment;
	conceded: number;
	minutes: number;
}

/** Goals conceded by moment beside the minutes trained on it. Goals with no origin stay out. */
export function concededAgainstTrained(
	logs: readonly SeasonGameLog[],
	trained: TrainedMinutes,
): MomentRow[] {
	const conceded = new Map<string, number>();
	for (const log of logs) {
		for (const e of log.events) {
			const moment = e.type === "GOAL" && e.team === "THEM" && e.outcome;
			const row = moment ? MOMENT_OF_ORIGIN[moment] : undefined;
			if (row) conceded.set(row, (conceded.get(row) ?? 0) + 1);
		}
	}
	return DEFENDING_MOMENTS.map((moment) => ({
		moment,
		conceded: conceded.get(moment) ?? 0,
		minutes: trained.moments[moment] ?? 0,
	}));
}

const MIN_GOALS_TO_ASK = 2;

/**
 * The moment most worth a conversation: the biggest gap between its share of goals conceded and
 * its share of minutes trained. It only ever prompts a question, and needs at least two goals.
 */
export function momentToDiscuss(rows: readonly MomentRow[]): MomentRow | null {
	const goals = rows.reduce((sum, r) => sum + r.conceded, 0);
	const minutes = rows.reduce((sum, r) => sum + r.minutes, 0);
	if (goals === 0) return null;
	const gap = (r: MomentRow) => r.conceded / goals - (minutes > 0 ? r.minutes / minutes : 0);
	const [top] = rows.filter((r) => r.conceded >= MIN_GOALS_TO_ASK).sort((a, b) => gap(b) - gap(a));
	return top && gap(top) > 0 ? top : null;
}

const ROLLING_GAMES = 4;

export interface TrendPoint {
	eventId: string;
	date: string;
	opponent: string;
	/** Goals conceded per game, over this game and the three before it. */
	average: number;
}

export function concededTrend(logs: readonly SeasonGameLog[]): TrendPoint[] {
	const conceded = logs.map(
		(log) => log.events.filter((e) => e.type === "GOAL" && e.team === "THEM").length,
	);
	return logs.map((log, index) => {
		const window = conceded.slice(Math.max(0, index - ROLLING_GAMES + 1), index + 1);
		return {
			eventId: log.eventId,
			date: log.startsAt.slice(0, 10),
			opponent: log.opponent,
			average: window.reduce((sum, n) => sum + n, 0) / window.length,
		};
	});
}

const OBSERVER_TYPES = new Set(["POSSESSION", "RECOVERY", "LOSS", "DUEL", "GK_ACTION"]);

/** How many games have Observador lines, so a report can say what it rests on. */
export function observerGames(logs: readonly SeasonGameLog[]): number {
	return logs.filter((log) => log.events.some((e) => OBSERVER_TYPES.has(e.type))).length;
}
