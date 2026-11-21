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

/** A teammate as far as shirt numbers go. */
export interface JerseyHolder {
	readonly id: string;
	readonly name: string;
	readonly jerseyNumber: number | null;
}

/**
 * Why a typed shirt number can't be saved: not 0–99, or another player on the team wears it.
 * Null when it can. Admin and coach refuse the same numbers before the backend does.
 */
export function jerseyNumberError(
	text: string,
	selfId: string,
	teammates: readonly JerseyHolder[],
): string | null {
	const number = parseJerseyNumber(text);
	if (number === undefined) return t("common.rosterEntry.numberInvalid");
	if (number === null) return null;
	const owner = teammates.find((m) => m.id !== selfId && m.jerseyNumber === number);
	return owner
		? t("common.rosterEntry.numberTaken", { number: text.trim(), owner: owner.name })
		: null;
}
