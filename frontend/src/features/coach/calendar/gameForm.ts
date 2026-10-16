import type { AnalysisMode, GameDetails, GameResult, HomeAway } from "@/api/coachCalendar";

/** The game's fields as they are typed: numbers stay text until the form is sent. */
export interface GameForm {
	homeAway: HomeAway;
	opponent: string;
	competition: string;
	official: boolean;
	serie: string;
	round: string;
	venue: string;
	halfMinutes: "20" | "25" | "30";
	analysisMode: AnalysisMode;
	recordPlayers: boolean;
	goalsFor: string;
	goalsAgainst: string;
	extraTimeFor: string;
	extraTimeAgainst: string;
	penaltiesFor: string;
	penaltiesAgainst: string;
}

export const HALF_MINUTES = ["20", "25", "30"] as const;

export function emptyGameForm(competition = ""): GameForm {
	return {
		homeAway: "HOME",
		opponent: "",
		competition,
		official: true,
		serie: "",
		round: "",
		venue: "",
		halfMinutes: "25",
		analysisMode: "SIMPLE",
		recordPlayers: true,
		goalsFor: "",
		goalsAgainst: "",
		extraTimeFor: "",
		extraTimeAgainst: "",
		penaltiesFor: "",
		penaltiesAgainst: "",
	};
}

const text = (n: number | null) => (n == null ? "" : String(n));

export function toGameForm(game: GameDetails): GameForm {
	return {
		homeAway: game.homeAway,
		opponent: game.opponent,
		competition: game.competition ?? "",
		official: game.official,
		serie: game.serie ?? "",
		round: game.round ?? "",
		venue: game.venue ?? "",
		halfMinutes: HALF_MINUTES.find((m) => Number(m) === game.halfMinutes) ?? "25",
		analysisMode: game.analysisMode,
		recordPlayers: game.recordPlayers,
		goalsFor: text(game.result.goalsFor),
		goalsAgainst: text(game.result.goalsAgainst),
		extraTimeFor: text(game.result.extraTimeFor),
		extraTimeAgainst: text(game.result.extraTimeAgainst),
		penaltiesFor: text(game.result.penaltiesFor),
		penaltiesAgainst: text(game.result.penaltiesAgainst),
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

export function toGameDetails(form: GameForm): GameDetails {
	const result: GameResult = {
		goalsFor: parseCount(form.goalsFor),
		goalsAgainst: parseCount(form.goalsAgainst),
		extraTimeFor: parseCount(form.extraTimeFor),
		extraTimeAgainst: parseCount(form.extraTimeAgainst),
		penaltiesFor: parseCount(form.penaltiesFor),
		penaltiesAgainst: parseCount(form.penaltiesAgainst),
	};
	return {
		homeAway: form.homeAway,
		opponent: form.opponent.trim(),
		competition: orNull(form.competition),
		official: form.official,
		serie: orNull(form.serie),
		round: orNull(form.round),
		venue: orNull(form.venue),
		halfMinutes: Number(form.halfMinutes),
		analysisMode: form.analysisMode,
		recordPlayers: form.recordPlayers,
		result,
		externalSource: null,
		externalId: null,
	};
}

/** Whether the game can be saved: it needs an opponent, and results that are whole numbers. */
export function gameProblem(form: GameForm): "opponent" | "result" | null {
	if (form.opponent.trim() === "") return "opponent";
	const counts = [
		form.goalsFor,
		form.goalsAgainst,
		form.extraTimeFor,
		form.extraTimeAgainst,
		form.penaltiesFor,
		form.penaltiesAgainst,
	];
	if (counts.some((c) => c.trim() !== "" && parseCount(c) === null)) return "result";
	return null;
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
