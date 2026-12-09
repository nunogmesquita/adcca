import type {
	GameDetails,
	GameDetailsInput,
	GameResult,
	GameStatus,
	HomeAway,
	SetScore,
} from "@/api/coachCalendar";

/** The game's fields as they are typed: numbers stay text until the form is sent. */
export interface GameForm {
	homeAway: HomeAway;
	/** The club picked; empty until one is. */
	opponentClubId: string;
	/** The club's name, for showing it beside our team. */
	opponent: string;
	status: GameStatus;
	/** The team's competition entry; empty for a one-off typed in `competition`. */
	competitionId: string;
	/** A one-off competition's name, when no entry is picked. */
	competition: string;
	official: boolean;
	serie: string;
	round: string;
	/** Where an away game is played; home games are always at the club's pavilion. */
	venue: string;
	venueMapsUrl: string;
	halfMinutes: "20" | "25" | "30";
	recordPlayers: boolean;
	goalsFor: string;
	goalsAgainst: string;
	/** Ticked when the game went to extra time; only then are its goals asked for and sent. */
	hadExtraTime: boolean;
	extraTimeFor: string;
	extraTimeAgainst: string;
	/** Ticked when the game went to penalties. */
	hadPenalties: boolean;
	penaltiesFor: string;
	penaltiesAgainst: string;
	/** A volleyball result, one row per set, as typed. */
	sets: SetRow[];
}

export interface SetRow {
	pointsFor: string;
	pointsAgainst: string;
}

/** The most sets a volleyball game has. */
export const MAX_SETS = 5;

export const HALF_MINUTES = ["20", "25", "30"] as const;

/** A new game, on the team's entry `competitionId` when it has one. */
export function emptyGameForm(competitionId = ""): GameForm {
	return {
		homeAway: "HOME",
		opponentClubId: "",
		opponent: "",
		status: "SCHEDULED",
		competitionId,
		competition: "",
		official: true,
		serie: "",
		round: "",
		venue: "",
		venueMapsUrl: "",
		halfMinutes: "25",
		recordPlayers: true,
		goalsFor: "",
		goalsAgainst: "",
		hadExtraTime: false,
		extraTimeFor: "",
		extraTimeAgainst: "",
		hadPenalties: false,
		penaltiesFor: "",
		penaltiesAgainst: "",
		sets: [],
	};
}

const text = (n: number | null) => (n == null ? "" : String(n));

export function toGameForm(game: GameDetails): GameForm {
	return {
		homeAway: game.homeAway,
		opponentClubId: game.opponentClubId ?? "",
		opponent: game.opponent,
		status: game.status,
		competitionId: game.competitionId ?? "",
		competition: game.competition ?? "",
		official: game.official,
		serie: game.serie ?? "",
		round: game.round ?? "",
		venue: game.homeAway === "AWAY" ? (game.venue ?? "") : "",
		venueMapsUrl: game.homeAway === "AWAY" ? (game.venueMapsUrl ?? "") : "",
		halfMinutes: HALF_MINUTES.find((m) => Number(m) === game.halfMinutes) ?? "25",
		recordPlayers: game.recordPlayers,
		goalsFor: text(game.result.goalsFor),
		goalsAgainst: text(game.result.goalsAgainst),
		hadExtraTime: game.result.extraTimeFor != null || game.result.extraTimeAgainst != null,
		extraTimeFor: text(game.result.extraTimeFor),
		extraTimeAgainst: text(game.result.extraTimeAgainst),
		hadPenalties: game.result.penaltiesFor != null || game.result.penaltiesAgainst != null,
		penaltiesFor: text(game.result.penaltiesFor),
		penaltiesAgainst: text(game.result.penaltiesAgainst),
		sets: (game.result.sets ?? []).map((s) => ({
			pointsFor: String(s.pointsFor),
			pointsAgainst: String(s.pointsAgainst),
		})),
	};
}

/** A whole number from the text, or null when it is empty or not a number 0 or more. */
export function parseCount(value: string): number | null {
	const trimmed = value.trim();
	if (trimmed === "") return null;
	const n = Number(trimmed);
	return Number.isInteger(n) && n >= 0 ? n : null;
}

const orNull = (value: string) => (value.trim() === "" ? null : value.trim());

const filledSets = (rows: SetRow[]) =>
	rows.filter((r) => r.pointsFor.trim() !== "" || r.pointsAgainst.trim() !== "");

/** The sets typed so far, as the server takes them; rows left empty are not sets. */
export function toSetScores(rows: SetRow[]): SetScore[] {
	return filledSets(rows).map((r) => ({
		pointsFor: parseCount(r.pointsFor) ?? 0,
		pointsAgainst: parseCount(r.pointsAgainst) ?? 0,
	}));
}

/** A team with `setScores` (volleyball) sends its sets; the server counts the sets won. */
export function toGameDetails(form: GameForm, setScores = false): GameDetailsInput {
	const sets = toSetScores(form.sets);
	const result: GameResult = setScores
		? {
				goalsFor: null,
				goalsAgainst: null,
				extraTimeFor: null,
				extraTimeAgainst: null,
				penaltiesFor: null,
				penaltiesAgainst: null,
				sets: sets.length > 0 ? sets : null,
			}
		: {
				goalsFor: parseCount(form.goalsFor),
				goalsAgainst: parseCount(form.goalsAgainst),
				extraTimeFor: form.hadExtraTime ? parseCount(form.extraTimeFor) : null,
				extraTimeAgainst: form.hadExtraTime ? parseCount(form.extraTimeAgainst) : null,
				penaltiesFor: form.hadPenalties ? parseCount(form.penaltiesFor) : null,
				penaltiesAgainst: form.hadPenalties ? parseCount(form.penaltiesAgainst) : null,
			};
	return {
		homeAway: form.homeAway,
		opponentClubId: form.opponentClubId,
		status: form.status,
		// A picked entry gives the game its name and phase; the server copies them.
		competitionId: form.official && form.competitionId !== "" ? form.competitionId : null,
		competition: form.official ? orNull(form.competition) : null,
		official: form.official,
		serie: form.official ? orNull(form.serie) : null,
		round: form.official ? orNull(form.round) : null,
		venue: form.homeAway === "AWAY" ? orNull(form.venue) : null,
		venueMapsUrl: form.homeAway === "AWAY" ? orNull(form.venueMapsUrl) : null,
		halfMinutes: Number(form.halfMinutes),
		// Every game records its players live; the choice to keep only the score is gone.
		recordPlayers: true,
		result,
	};
}

/**
 * Whether the game can be saved: it needs an opponent, and results that are whole numbers. Sets
 * need both scores, a winner each, and a match that is not drawn, as the server checks.
 */
export function gameProblem(
	form: GameForm,
	setScores = false,
): "opponent" | "mapsUrl" | "result" | "sets" | null {
	if (form.opponentClubId === "") return "opponent";
	if (form.homeAway === "AWAY" && !isMapsUrl(form.venueMapsUrl)) return "mapsUrl";
	if (setScores) return setsProblem(form.sets) ? "sets" : null;
	const counts = [
		form.goalsFor,
		form.goalsAgainst,
		...(form.hadExtraTime ? [form.extraTimeFor, form.extraTimeAgainst] : []),
		...(form.hadPenalties ? [form.penaltiesFor, form.penaltiesAgainst] : []),
	];
	if (counts.some((c) => c.trim() !== "" && parseCount(c) === null)) return "result";
	return null;
}

/** An empty link, or one that starts with https:// as the server requires. */
export function isMapsUrl(value: string): boolean {
	const url = value.trim();
	return url === "" || url.startsWith("https://");
}

function setsProblem(rows: SetRow[]): boolean {
	const filled = filledSets(rows);
	if (filled.length === 0) return false;
	if (filled.length > MAX_SETS) return true;
	const scores = filled.map((r) => [parseCount(r.pointsFor), parseCount(r.pointsAgainst)]);
	if (scores.some(([f, a]) => f == null || a == null || f === a)) return true;
	const won = scores.filter(([f, a]) => (f ?? 0) > (a ?? 0)).length;
	return won * 2 === filled.length;
}

/** "25-20 · 18-25 · 25-23" with the home side first, as the score line has it; null with no sets. */
export function setsLine(game: GameDetails): string | null {
	const sets = game.result.sets;
	if (!sets?.length) return null;
	return sets
		.map((s) =>
			game.homeAway === "HOME"
				? `${s.pointsFor}-${s.pointsAgainst}`
				: `${s.pointsAgainst}-${s.pointsFor}`,
		)
		.join(" · ");
}

/** "4 – 2" for a finished game, or null while either side's goals are missing. */
export function scoreLine(game: GameDetails): string | null {
	const { goalsFor, goalsAgainst } = game.result;
	if (goalsFor == null || goalsAgainst == null) return null;
	return game.homeAway === "HOME"
		? `${goalsFor} – ${goalsAgainst}`
		: `${goalsAgainst} – ${goalsFor}`;
}

/** Won, drawn or lost from our side's goals, or null while there is no result. */
export function outcome(game: GameDetails): "win" | "draw" | "loss" | null {
	const { goalsFor, goalsAgainst } = game.result;
	if (goalsFor == null || goalsAgainst == null) return null;
	if (goalsFor === goalsAgainst) return "draw";
	return goalsFor > goalsAgainst ? "win" : "loss";
}
