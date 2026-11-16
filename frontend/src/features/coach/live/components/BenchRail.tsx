import { t } from "@/i18n";
import { formatClock } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";

interface BenchRailProps {
	readonly bench: readonly LivePlayer[];
	/** Total seconds on court so far, per player. */
	readonly played: Readonly<Record<string, number>>;
	readonly picked: string | null;
	readonly enabled: boolean;
	readonly onPick: (playerId: string) => void;
}

/** The bench with each player's total minutes: tap who comes on, then who goes off. */
export function BenchRail({ bench, played, picked, enabled, onPick }: BenchRailProps) {
	return (
		<section aria-label={t("coach.live.bench")} className="min-w-0 space-y-1.5">
			<p className="text-sm font-medium text-text-light">{t("coach.live.benchTime")}</p>
			<div className="flex gap-1.5 overflow-x-auto md:flex-col md:overflow-visible">
				{bench.map((player) => {
					const seconds = played[player.id] ?? 0;
					return (
						<button
							key={player.id}
							type="button"
							disabled={!enabled}
							aria-pressed={picked === player.id}
							onClick={() => onPick(player.id)}
							className={`min-h-14 min-w-[130px] shrink-0 cursor-pointer rounded-lg border px-3 py-1.5 text-left text-sm disabled:cursor-default ${
								picked === player.id
									? "border-navy-fill bg-navy-fill text-on-navy-fill"
									: "border-border bg-surface text-on-surface"
							}`}
						>
							<b className="block truncate font-semibold">{playerLabel(player)}</b>
							<small className="text-xs tabular-nums">
								{seconds > 0
									? t("coach.live.playedFor", { time: formatClock(seconds) })
									: t("coach.live.notOnYet")}
							</small>
						</button>
					);
				})}
			</div>
		</section>
	);
}
