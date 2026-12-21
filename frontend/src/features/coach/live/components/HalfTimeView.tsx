import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { formatClock, goalsToComplete, type LiveEvent, sortEvents } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";
import { MinutesList } from "./MinutesList";
import { PlayerFace } from "./PlayerFace";

interface HalfTimeViewProps {
	readonly events: readonly LiveEvent[];
	readonly teamName: string;
	readonly opponent: string;
	readonly players: readonly LivePlayer[];
	/** Seconds on court in the half just played, per player. */
	readonly played: Readonly<Record<string, number>>;
	readonly sentOff?: readonly string[];
	readonly injured?: readonly string[];
	readonly enabled: boolean;
	readonly onComplete: (goal: LiveEvent) => void;
}

/** The break: the goals still to complete, and every player's minutes, least played first. */
export function HalfTimeView({
	events,
	teamName,
	opponent,
	players,
	played,
	sentOff = [],
	injured = [],
	enabled,
	onComplete,
}: HalfTimeViewProps) {
	const byId = new Map(players.map((p) => [p.id, p]));
	const scorerOf = (goal: LiveEvent) => (goal.athleteId ? byId.get(goal.athleteId) : undefined);
	const goals = sortEvents(events).filter((e) => e.type === "GOAL");
	const toComplete = new Set(goalsToComplete(events).map((e) => e.id));

	return (
		<section aria-label={t("coach.live.halfTime")} className="space-y-3">
			{goals.length > 0 && (
				<section className="rounded-lg border border-border bg-surface p-3.5">
					<h3 className="mb-1 text-base font-semibold text-on-surface">{t("coach.live.goals")}</h3>
					<ul className="divide-y divide-border">
						{goals.map((goal) => (
							<li key={goal.id} className="flex min-h-11 items-center gap-2 text-sm">
								<time className="w-12 tabular-nums text-text-light">
									{formatClock(goal.second)}
								</time>
								<span className="flex min-w-0 flex-1 items-center gap-2 text-on-surface">
									{scorerOf(goal) && (
										<PlayerFace player={scorerOf(goal) as LivePlayer} size="xxs" />
									)}
									<span className="min-w-0">
										{goal.team === "US" ? teamName : opponent}
										{scorerOf(goal) ? `, ${playerLabel(scorerOf(goal) as LivePlayer)}` : ""}
									</span>
								</span>
								{toComplete.has(goal.id) && enabled && (
									<Button size="sm" variant="outline" onClick={() => onComplete(goal)}>
										{t("coach.live.complete")}
									</Button>
								)}
							</li>
						))}
					</ul>
				</section>
			)}
			<MinutesList
				title={t("coach.live.minutesFirstHalf")}
				rows={players.map((player) => ({
					player,
					seconds: [played[player.id] ?? 0],
					sentOff: sentOff.includes(player.id),
					injured: injured.includes(player.id),
				}))}
			/>
		</section>
	);
}
