import type { HomeAway } from "@/api/coachCalendar";
import { addDays } from "@/features/coach/calendar/calendarDates";
import { clubKey } from "@/features/games/clubSearch";
import { t } from "@/i18n";

/** One row of the season grid, as typed: a jornada of one team. */
export interface GridRow {
	key: string;
	/** "YYYY-MM-DD"; empty until typed. */
	date: string;
	/** "HH:MM", or empty for "hora a confirmar". */
	time: string;
	homeAway: HomeAway;
	/** The club's name; a name not on the list becomes a new club on save. */
	opponent: string;
}

let next = 0;

export function emptyRow(after?: GridRow): GridRow {
	next += 1;
	return {
		key: `row-${next}`,
		// A league plays weekly: the next jornada is usually a week later, at the same time.
		date: after?.date ? addDays(after.date, 7) : "",
		time: after?.time ?? "",
		homeAway: after?.homeAway === "HOME" ? "AWAY" : "HOME",
		opponent: "",
	};
}

/** The rows with a date and an opponent; the grid saves only once every row is complete. */
export function incompleteRows(rows: readonly GridRow[]): GridRow[] {
	return rows.filter((r) => r.date === "" || r.opponent.trim() === "");
}

/** 1 August to 31 July of a season named "2026/2027". */
export function seasonBounds(season: string): { from: string; to: string } | null {
	const match = /^(\d{4})\/(\d{4})$/.exec(season);
	if (!match) return null;
	return { from: `${match[1]}-08-01`, to: `${match[2]}-07-31` };
}

/**
 * Warnings, not blocks: a day the team already plays (concentrações have several games a day, so
 * it may be meant), or a date outside the season.
 */
export function gridWarnings(
	rows: readonly GridRow[],
	takenDays: readonly string[],
	season: string,
): string[] {
	const warnings: string[] = [];
	const bounds = seasonBounds(season);
	const seen = new Set(takenDays);
	for (const row of rows) {
		if (row.date === "") continue;
		if (seen.has(row.date))
			warnings.push(t("games.admin.season.sameDay", { date: dayLabel(row.date) }));
		seen.add(row.date);
		if (bounds && (row.date < bounds.from || row.date > bounds.to)) {
			warnings.push(t("games.admin.season.outsideSeason", { date: dayLabel(row.date), season }));
		}
	}
	return [...new Set(warnings)];
}

/** The names typed that are not on the clubs list yet, once each. */
export function newClubNames(
	rows: readonly GridRow[],
	clubs: readonly { name: string }[],
): string[] {
	const known = new Set(clubs.map((c) => clubKey(c.name)));
	const fresh = new Map<string, string>();
	for (const row of rows) {
		const key = clubKey(row.opponent);
		if (key !== "" && !known.has(key) && !fresh.has(key)) fresh.set(key, row.opponent.trim());
	}
	return [...fresh.values()];
}

/** "17/10" for warnings. */
function dayLabel(date: string): string {
	const [, m, d] = date.split("-");
	return `${d}/${m}`;
}
