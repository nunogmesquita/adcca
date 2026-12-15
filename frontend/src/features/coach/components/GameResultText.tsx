import type { TeamEvent } from "@/api/coachCalendar";
import { TONE_CLASSES } from "@/components/ui/status";
import { gameResult } from "../calendar/eventStyle";
import { RESULT_TONE } from "./ScoreBadge";

interface GameResultTextProps {
	/** A game with its result. */
	readonly event: TeamEvent;
}

/**
 * "V 5-0, CR Candoso" with the score coloured by the outcome: green for a win, amber for a draw,
 * red for a loss, in the status tones that have their own dark-mode shades.
 */
export function GameResultText({ event }: GameResultTextProps) {
	const result = gameResult(event);
	if (!result) return null;
	return (
		<span>
			<span
				className={`whitespace-nowrap rounded px-1.5 py-0.5 font-semibold tabular-nums ${TONE_CLASSES[RESULT_TONE[result.outcome]]}`}
			>
				{result.score}
			</span>
			, {result.opponent}
		</span>
	);
}
