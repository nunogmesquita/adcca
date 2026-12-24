import { t } from "@/i18n";
import { formatClock, type LiveEvent } from "./liveGame";
import { type LivePlayer, playerLabel } from "./livePlayers";

interface GoalNames {
	readonly players: readonly LivePlayer[];
	readonly teamName: string;
	readonly opponent: string;
}

/** Which goal it is: when, whose, and who scored it. */
export function goalText(goal: LiveEvent, { players, teamName, opponent }: GoalNames): string {
	const scorer = goal.athleteId ? players.find((p) => p.id === goal.athleteId) : undefined;
	return [
		t("coach.report.atHalf", { half: String(goal.half), time: formatClock(goal.second) }),
		goal.team === "US" ? teamName : opponent,
		scorer && playerLabel(scorer),
	]
		.filter(Boolean)
		.join(" · ");
}
