import { t } from "@/i18n";
import { ScoreBadge } from "./ScoreBadge";

interface GameScoreboardProps {
	/** "2 – 4", home first; null while there is no result. */
	readonly score: string | null;
	readonly result: "win" | "draw" | "loss" | null;
	/** Volleyball's points per set, under the score. */
	readonly setsLine?: string | null;
	readonly source: "LIVE" | "TYPED" | null;
	readonly liveState: "NONE" | "IN_PROGRESS" | "FINISHED";
}

/** The game's score in its header: large, with where it came from or that the game is still on. */
export function GameScoreboard({
	score,
	result,
	setsLine,
	source,
	liveState,
}: GameScoreboardProps) {
	if (!score || !result) {
		return <p className="text-sm text-text-light">{t("coach.games.noResult")}</p>;
	}
	const caption =
		liveState === "IN_PROGRESS"
			? t("coach.result.inProgress")
			: source === "LIVE"
				? t("coach.result.fromLive")
				: null;
	return (
		<div className="text-center sm:text-right">
			<ScoreBadge score={score} result={result} size="lg" />
			{setsLine && <p className="mt-1 text-xs tabular-nums text-text-light">{setsLine}</p>}
			{caption && <p className="mt-1 text-xs font-medium text-text-light">{caption}</p>}
		</div>
	);
}
