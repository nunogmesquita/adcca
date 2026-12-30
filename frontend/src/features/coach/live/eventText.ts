import { t } from "@/i18n";
import type { LiveEvent } from "./liveGame";
import type { LivePlayer } from "./livePlayers";

/** Who is who in a game: the players by id, and what each side is called. */
export interface GameNames {
	readonly players: readonly LivePlayer[];
	readonly teamName: string;
	readonly opponent: string;
}

/** "12'05": a moment of a half, to the second. */
export function momentText(second: number): string {
	return `${Math.floor(second / 60)}'${String(second % 60).padStart(2, "0")}`;
}

/** The side a line is about, by name; nothing for one that is about neither. */
export function sideName(team: LiveEvent["team"], names: Omit<GameNames, "players">): string {
	if (!team) return "";
	return team === "US" ? names.teamName : names.opponent;
}

/** What came of it, such as the kind of goal; nothing when the line has no outcome. */
export function outcomeText(outcome: string | null): string {
	return outcome ? t(`coach.live.outcome.${outcome as "JOGADA"}`) : "";
}

/** One line of the log in words: "12' ADCCA Golo (Jogada) · Ana". [when] replaces the minute. */
export function describeLine(
	e: LiveEvent,
	names: GameNames,
	when = `${Math.floor(e.second / 60)}'`,
): string {
	const nameOf = (id: string) => names.players.find((p) => p.id === id)?.name ?? "";
	const parts = [when, sideName(e.team, names), t(`coach.live.event.${e.type}`)];
	if (e.outcome) parts.push(`(${outcomeText(e.outcome)})`);
	else if (e.type === "GOAL") parts.push(`(${t("coach.live.toComplete")})`);
	if (e.details?.tactic) parts.push(e.details.tactic);
	if (e.athleteId) parts.push(`· ${nameOf(e.athleteId)}`);
	if (e.athleteInId) parts.push(`→ ${nameOf(e.athleteInId)}`);
	return parts.filter(Boolean).join(" ");
}
