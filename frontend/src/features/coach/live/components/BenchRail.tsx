import { t } from "@/i18n";
import { formatClock } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";
import type { DragSpot } from "../useCourtDrag";
import { PlayerFace } from "./PlayerFace";

interface BenchRailProps {
	readonly bench: readonly LivePlayer[];
	/** Total seconds on court so far, per player. */
	readonly played: Readonly<Record<string, number>>;
	/** Players hurt and not back on: greyed out with a tag, still able to come back on. */
	readonly injured?: readonly string[];
	/** Who is picked to come on, in the order they were tapped. */
	readonly picked: readonly string[];
	readonly enabled: boolean;
	readonly onPick: (playerId: string) => void;
	/** Makes a player draggable and a drop target, from [useCourtDrag]. */
	readonly dragHandle?: (spot: DragSpot, label: string) => Record<string, unknown>;
}

/** The bench with each player's total minutes: tap who comes on (one or several), then who goes off. */
export function BenchRail({
	bench,
	played,
	injured = [],
	picked,
	enabled,
	onPick,
	dragHandle,
}: BenchRailProps) {
	return (
		<section aria-label={t("coach.live.bench")} className="min-w-0 space-y-1.5">
			<p className="text-sm font-medium text-text-light">{t("coach.live.benchTime")}</p>
			<div className="flex gap-1.5 overflow-x-auto md:flex-col md:overflow-visible">
				{bench.map((player) => {
					const seconds = played[player.id] ?? 0;
					const on = picked.includes(player.id);
					const hurt = injured.includes(player.id);
					return (
						<button
							key={player.id}
							type="button"
							disabled={!enabled}
							aria-pressed={on}
							onClick={() => onPick(player.id)}
							{...dragHandle?.({ kind: "bench", id: player.id }, playerLabel(player))}
							className={`min-h-14 min-w-[130px] shrink-0 cursor-pointer touch-manipulation select-none rounded-lg border px-3 py-1.5 text-left text-sm [-webkit-touch-callout:none] disabled:cursor-default ${
								on
									? "border-navy-fill bg-navy-fill text-on-navy-fill"
									: hurt
										? "border-border bg-surface-container text-text-light opacity-70"
										: "border-border bg-surface text-on-surface"
							}`}
						>
							<span className="flex items-center gap-2">
								<PlayerFace player={player} />
								<span className="min-w-0">
									<b className="block truncate font-semibold">{playerLabel(player)}</b>
									{hurt && (
										<small className="block text-xs font-semibold text-status-danger-text">
											{t("coach.live.injuredTag")}
										</small>
									)}
									<small className="text-xs tabular-nums">
										{seconds > 0
											? t("coach.live.playedFor", { time: formatClock(seconds) })
											: t("coach.live.notOnYet")}
									</small>
								</span>
							</span>
						</button>
					);
				})}
			</div>
		</section>
	);
}
