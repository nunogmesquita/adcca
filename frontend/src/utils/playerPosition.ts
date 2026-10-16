import { t } from "@/i18n";

export const PLAYER_POSITIONS = ["GR", "FIXO", "ALA", "UNIVERSAL", "PIVOT"] as const;

export type PlayerPosition = (typeof PLAYER_POSITIONS)[number];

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
