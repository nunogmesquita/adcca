import { t } from "@/i18n";
import { type GameNames, sideName } from "./eventText";
import { formatClock, type LiveEvent } from "./liveGame";
import { playerLabel } from "./livePlayers";

/** Which goal it is: when, whose, and who scored it. */
export function goalText(goal: LiveEvent, names: GameNames): string {
	const scorer = goal.athleteId ? names.players.find((p) => p.id === goal.athleteId) : undefined;
	return [
		t("coach.report.atHalf", { half: String(goal.half), time: formatClock(goal.second) }),
		sideName(goal.team, names),
		scorer && playerLabel(scorer),
	]
		.filter(Boolean)
		.join(" · ");
}
