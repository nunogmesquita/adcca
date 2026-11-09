import type { TeamFeatures } from "@/api/teams";
import { FUTSAL, VOLEIBOL } from "@/utils/sportRules";

const LEAN: TeamFeatures = {
	full: false,
	games: false,
	liveGame: false,
	setScores: false,
	video: false,
	playbook: false,
	warmup: false,
	planning: "NONE",
	tagging: false,
	isolatedTechniqueWarning: false,
	tactics: false,
	physical: false,
	wellness: false,
	loadNumbers: false,
	growth: false,
	maturity: false,
	emd: false,
	fitnessTests: [],
	goalkeeper: false,
	positions: [],
	showPositions: false,
	playerRatings: false,
	competitiveStats: false,
};

/**
 * The sports with an exercise library among a coach's: those whose teams plan, futsal first.
 * Futsal when the coach has none, as the library was before it had sports.
 */
export function librarySports(sports: readonly string[]): string[] {
	const planning = [...new Set(sports)].filter((s) => featuresOfSport(s).full);
	planning.sort((a, b) => Number(b === FUTSAL) - Number(a === FUTSAL) || a.localeCompare(b, "pt"));
	return planning.length > 0 ? planning : [FUTSAL];
}

/**
 * What a team has when the backend could not say, as when a futsal game opens with no connection:
 * the sport's features without anything an escalão adds. The backend's `TeamFeatures` is the rule.
 */
export function featuresOfSport(sport: string): TeamFeatures {
	if (sport === FUTSAL) {
		return {
			...LEAN,
			full: true,
			games: true,
			liveGame: true,
			physical: true,
			loadNumbers: true,
			goalkeeper: true,
			showPositions: true,
			competitiveStats: true,
		};
	}
	if (sport === VOLEIBOL) {
		return {
			...LEAN,
			full: true,
			games: true,
			setScores: true,
			planning: "OPTIONAL",
			physical: true,
			wellness: true,
			loadNumbers: true,
			growth: true,
			maturity: true,
			emd: true,
			competitiveStats: true,
		};
	}
	return LEAN;
}
