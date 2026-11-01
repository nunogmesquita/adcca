import type { Outcome } from "./liveGame";
import type { NewLine } from "./useLiveGame";

export const ORIGINS = [
	"INTERCECAO",
	"DESARME",
	"DEFESA_GR",
	"ERRO_ADVERSARIO",
	"REPOSICAO",
] as const;
export const MOMENTS = [
	"ATAQUE_ORGANIZADO",
	"CONTRA_ATAQUE",
	"BOLA_PARADA",
	"CINCO_X_QUATRO",
] as const;
export const PASS_BANDS = ["0", "1-2", "3-5", "6+"] as const;

export interface PossessionDraft {
	origin?: string;
	zone?: number;
	moment?: string;
	end?: Outcome;
	endZone?: number;
	athleteId?: string | null;
	passes?: string;
}

const GOAL_ORIGIN: Readonly<Record<string, string>> = {
	ATAQUE_ORGANIZADO: "JOGADA",
	CONTRA_ATAQUE: "CONTRA_ATAQUE",
	BOLA_PARADA: "BOLA_PARADA",
	CINCO_X_QUATRO: "CINCO_X_QUATRO",
};

const SHOT_RESULT: Readonly<Record<string, string>> = {
	REMATE_ENQUADRADO: "ENQUADRADO",
	REMATE_FORA: "FORA",
};

/**
 * The lines a finished possession leaves on the log. A goal, shot or loss also counts as what it
 * is, so the score and the statistics stay the same whichever screen recorded it.
 */
export function possessionLines(draft: PossessionDraft): NewLine[] {
	const { origin, zone, moment, end, endZone, athleteId = null, passes } = draft;
	const details = { origin, zone, moment, endZone, passes };
	const lines: NewLine[] = [
		{ type: "POSSESSION", team: "US", outcome: end ?? null, athleteId, details },
	];
	if (end === "GOLO") {
		lines.push({
			type: "GOAL",
			team: "US",
			outcome: (moment && GOAL_ORIGIN[moment]) ?? null,
			athleteId,
		});
	}
	const shot = end && SHOT_RESULT[end];
	if (shot) lines.push({ type: "SHOT", team: "US", outcome: shot, athleteId });
	if (end === "PERDA" && endZone) {
		lines.push({ type: "LOSS", team: "US", athleteId, details: { zone: endZone } });
	}
	return lines;
}
