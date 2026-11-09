import { t } from "@/i18n";

const FUTSAL_POSITIONS = ["GR", "FIXO", "ALA", "UNIVERSAL", "PIVOT"] as const;
const VOLLEYBALL_POSITIONS = ["DISTRIBUIDOR", "OPOSTO", "CENTRAL", "ZONA4", "LIBERO"] as const;

/** Every position of every sport; [positionsOf] says which a team uses. */
export const PLAYER_POSITIONS = [...FUTSAL_POSITIONS, ...VOLLEYBALL_POSITIONS] as const;

export type PlayerPosition = (typeof PLAYER_POSITIONS)[number];

/**
 * The positions of a sport, as the backend's TeamFeatures has them: volleyball's Minis play without
 * fixed positions, and sports other than futsal and volleyball record none.
 */
export function positionsOf(sport: string, level = ""): readonly PlayerPosition[] {
	if (sport === "Futsal") return FUTSAL_POSITIONS;
	if (sport === "Voleibol") return /^\s*minis/i.test(level) ? [] : VOLLEYBALL_POSITIONS;
	return [];
}

export const MAX_JERSEY_NUMBER = 99;

export function positionLabel(position: PlayerPosition): string {
	return t(`common.playerPosition.${position}`);
}

/** The number a roster entry would hold, or null when the text is empty or not 0–99. */
export function parseJerseyNumber(text: string): number | null | undefined {
	const trimmed = text.trim();
	if (trimmed === "") return null;
	const number = Number(trimmed);
	if (!Number.isInteger(number) || number < 0 || number > MAX_JERSEY_NUMBER) return undefined;
	return number;
}
