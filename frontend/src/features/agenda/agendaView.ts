import type { AgendaGame } from "@/api/agenda";
import { lisbonParts, startOfWeek } from "@/features/coach/calendar/calendarDates";
import { t } from "@/i18n";

/** One side of a game as a row shows it: home first, as the fixture is written. */
export interface Side {
	name: string;
	initials: string;
	crestUrl: string | null;
	ours: boolean;
	/** Its goals or sets, saved or live; null while there is nothing to show. */
	score: number | null;
}

export function sidesOf(game: AgendaGame): [Side, Side] {
	const shown = game.live ?? game.score;
	const us: Side = {
		name: "ADCCA",
		initials: "AD",
		crestUrl: null,
		ours: true,
		score: shown?.goalsFor ?? null,
	};
	const them: Side = {
		name: game.opponent.name,
		initials: game.opponent.initials,
		crestUrl: game.opponent.crestUrl,
		ours: false,
		score: shown?.goalsAgainst ?? null,
	};
	return game.homeAway === "HOME" ? [us, them] : [them, us];
}

/** "Futsal, Infantis A", and ", particular" for a friendly. */
export function teamLabel(game: AgendaGame, withSport = true): string {
	const base = withSport ? `${game.sport}, ${game.teamName}` : game.teamName;
	return game.official ? base : `${base}, ${t("agenda.friendly")}`;
}

export type Tone = "neutral" | "win" | "draw" | "loss" | "live" | "warning" | "muted";

/** What the time column says: the time, "Ao vivo", "Final" with the outcome, or the game's status. */
export function leftColumn(game: AgendaGame): {
	main: string;
	small?: string;
	tone: Tone;
	struck?: boolean;
} {
	const time = game.timeTbd ? t("games.timeTbdShort") : lisbonParts(game.startsAt).time;
	if (game.status === "POSTPONED")
		return { main: time, small: t("games.status.POSTPONED"), tone: "warning", struck: true };
	if (game.status === "CANCELLED")
		return { main: time, small: t("games.status.CANCELLED"), tone: "warning", struck: true };
	if (game.state === "LIVE") {
		const half = game.live?.half;
		return {
			main: game.live ? t("agenda.live") : t("agenda.running"),
			small: half ? t("agenda.half", { half }) : undefined,
			tone: "live",
		};
	}
	if (game.state === "FINISHED") {
		if (!game.score) return { main: time, small: t("agenda.noResult"), tone: "muted" };
		const score = game.score;
		let goalsFor = score.goalsFor + (score.extraTimeFor ?? 0);
		let goalsAgainst = score.goalsAgainst + (score.extraTimeAgainst ?? 0);
		// A draw after extra time is settled on penalties.
		if (goalsFor === goalsAgainst && score.penaltiesFor != null && score.penaltiesAgainst != null) {
			goalsFor = score.penaltiesFor;
			goalsAgainst = score.penaltiesAgainst;
		}
		if (goalsFor === goalsAgainst)
			return { main: t("agenda.final"), small: t("agenda.draw"), tone: "draw" };
		return goalsFor > goalsAgainst
			? { main: t("agenda.final"), small: t("agenda.win"), tone: "win" }
			: { main: t("agenda.final"), small: t("agenda.loss"), tone: "loss" };
	}
	return { main: time, tone: "neutral" };
}

/** "a.p. 1–0 · g.p. 4–3" with the home side first, or null for a game settled in normal time. */
export function overtimeLine(game: AgendaGame): string | null {
	const score = game.score;
	if (!score) return null;
	const pair = (ours: number | null | undefined, theirs: number | null | undefined) =>
		game.homeAway === "HOME" ? `${ours ?? 0}–${theirs ?? 0}` : `${theirs ?? 0}–${ours ?? 0}`;
	const parts: string[] = [];
	if (score.extraTimeFor != null || score.extraTimeAgainst != null) {
		parts.push(t("agenda.extraTime", { score: pair(score.extraTimeFor, score.extraTimeAgainst) }));
	}
	if (score.penaltiesFor != null || score.penaltiesAgainst != null) {
		parts.push(t("agenda.penalties", { score: pair(score.penaltiesFor, score.penaltiesAgainst) }));
	}
	return parts.length > 0 ? parts.join(" · ") : null;
}

/** "25–21 22–25 25–18" with the home side first, or null without sets. */
export function setsLine(game: AgendaGame): string | null {
	const sets = game.score?.sets;
	if (!sets?.length) return null;
	return sets
		.map((s) =>
			game.homeAway === "HOME"
				? `${s.pointsFor}–${s.pointsAgainst}`
				: `${s.pointsAgainst}–${s.pointsFor}`,
		)
		.join(" ");
}

/** Games grouped by their Lisbon day, in order. */
export function byDay(games: readonly AgendaGame[]): { date: string; games: AgendaGame[] }[] {
	const days = new Map<string, AgendaGame[]>();
	for (const game of games) {
		const date = lisbonParts(game.startsAt).date;
		days.set(date, [...(days.get(date) ?? []), game]);
	}
	return [...days.entries()].map(([date, list]) => ({ date, games: list }));
}

const longDay = new Intl.DateTimeFormat("pt-PT", {
	weekday: "long",
	day: "numeric",
	month: "long",
	timeZone: "UTC",
});
const monthName = new Intl.DateTimeFormat("pt-PT", { month: "long", timeZone: "UTC" });

/** "Sábado, 14 de novembro". */
export function dayHeading(date: string): string {
	const text = longDay.format(new Date(`${date}T12:00:00Z`));
	return text.charAt(0).toUpperCase() + text.slice(1);
}

const shortMonth = (d: Date) => monthName.format(d).slice(0, 3);

/** "9 a 15 nov 2026", "28 set a 4 out 2026" or "29 dez 2026 a 4 jan 2027" for the week navigator. */
export function weekRange(from: string, to: string): string {
	const a = new Date(`${from}T12:00:00Z`);
	const b = new Date(`${to}T12:00:00Z`);
	const end = `${b.getUTCDate()} ${shortMonth(b)} ${b.getUTCFullYear()}`;
	if (a.getUTCFullYear() !== b.getUTCFullYear()) {
		return `${a.getUTCDate()} ${shortMonth(a)} ${a.getUTCFullYear()} a ${end}`;
	}
	if (a.getUTCMonth() !== b.getUTCMonth()) return `${a.getUTCDate()} ${shortMonth(a)} a ${end}`;
	return `${a.getUTCDate()} a ${end}`;
}

/**
 * The weeks the public agenda may show: from the week of 1 September to the week of 31 July. The
 * season turns over on 1 August, so in August the agenda already looks at the season to come.
 */
export function seasonWeeks(today: string): { first: string; last: string } {
	const [year, month] = today.split("-").map(Number) as [number, number];
	const start = month >= 8 ? year : year - 1;
	return {
		first: startOfWeek(`${start}-09-01`),
		last: startOfWeek(`${start + 1}-07-31`),
	};
}

/** [week] moved inside the season's weeks. */
export function clampWeek(week: string, bounds: { first: string; last: string }): string {
	if (week < bounds.first) return bounds.first;
	if (week > bounds.last) return bounds.last;
	return week;
}

/** "9 a 15 de novembro" for headings. */
export function weekRangeLong(from: string, to: string): string {
	return t("agenda.weekOf", {
		from: String(new Date(`${from}T12:00:00Z`).getUTCDate()),
		to: new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", timeZone: "UTC" }).format(
			new Date(`${to}T12:00:00Z`),
		),
	});
}
