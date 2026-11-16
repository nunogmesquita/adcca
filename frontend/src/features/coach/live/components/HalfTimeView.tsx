import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { formatClock, goalsToComplete, type LiveEvent, sortEvents } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";

const SHOWN = 5;

interface HalfTimeViewProps {
	readonly events: readonly LiveEvent[];
	readonly teamName: string;
	readonly opponent: string;
	readonly players: readonly LivePlayer[];
	/** Seconds on court in the half just played, per player. */
	readonly played: Readonly<Record<string, number>>;
	readonly enabled: boolean;
	readonly onComplete: (goal: LiveEvent) => void;
}

/** The break: the goals still to complete, and who has played least. */
export function HalfTimeView({
	events,
	teamName,
	opponent,
	players,
	played,
	enabled,
	onComplete,
}: HalfTimeViewProps) {
	const names = new Map(players.map((p) => [p.id, playerLabel(p)]));
	const goals = sortEvents(events).filter((e) => e.type === "GOAL");
	const toComplete = new Set(goalsToComplete(events).map((e) => e.id));
	const least = [...players]
		.sort((a, b) => (played[a.id] ?? 0) - (played[b.id] ?? 0))
		.slice(0, SHOWN);
	const most = Math.max(1, ...Object.values(played));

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
								<span className="min-w-0 flex-1 text-on-surface">
									{goal.team === "US" ? teamName : opponent}
									{goal.athleteId ? `, ${names.get(goal.athleteId) ?? ""}` : ""}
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
			<section className="rounded-lg border border-border bg-surface p-3.5">
				<h3 className="mb-1 text-base font-semibold text-on-surface">
					{t("coach.live.playedLeast")}
				</h3>
				<ul>
					{least.map((player) => {
						const seconds = played[player.id] ?? 0;
						return (
							<li
								key={player.id}
								className="grid grid-cols-[110px_minmax(0,1fr)_44px] items-center gap-2 py-1 text-sm"
							>
								<span className="truncate text-on-surface">{playerLabel(player)}</span>
								<span className="h-2.5 bg-surface-container">
									<i
										className="block h-full bg-navy-fill"
										style={{ width: `${(seconds / most) * 100}%` }}
									/>
								</span>
								<span className="text-right tabular-nums text-text-light">
									{formatClock(seconds)}
								</span>
							</li>
						);
					})}
				</ul>
			</section>
		</section>
	);
}
