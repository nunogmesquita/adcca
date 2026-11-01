import { t } from "@/i18n";
import { type LivePlayer, playerLabel } from "../livePlayers";
import type { Rotation } from "../matchReport";

interface RotationMapProps {
	readonly rotation: Rotation;
	readonly players: readonly LivePlayer[];
	/** Game second of half-time, to mark on the axis. */
	readonly halfTime: number;
}

/** Each player's stints against the goals scored and conceded, over the whole game. */
export function RotationMap({ rotation, players, halfTime }: RotationMapProps) {
	const at = (second: number) => `${rotation.length > 0 ? (second / rotation.length) * 100 : 0}%`;
	const rows = [...players].sort(
		(a, b) => (rotation.stints[b.id]?.length ? 1 : 0) - (rotation.stints[a.id]?.length ? 1 : 0),
	);

	return (
		<figure aria-label={t("coach.report.rotation")} className="m-0 space-y-1 overflow-x-auto">
			<div className="min-w-[520px] space-y-1">
				<div className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2">
					<span />
					<div className="relative h-5 bg-surface-container">
						<i
							className="absolute top-0 h-full w-px bg-on-surface"
							style={{ left: at(halfTime) }}
						/>
						{rotation.goals.map((goal) => (
							<b
								key={`${goal.at}-${goal.team}`}
								title={t(goal.team === "US" ? "coach.report.goalFor" : "coach.report.goalAgainst")}
								className={`absolute top-1 size-3 -translate-x-1/2 rounded-full ${
									goal.team === "US" ? "bg-status-success-text" : "bg-primary"
								}`}
								style={{ left: at(goal.at) }}
							/>
						))}
					</div>
				</div>
				{rows.map((player) => (
					<div
						key={player.id}
						className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2 text-sm"
					>
						<span className="truncate text-on-surface">{playerLabel(player)}</span>
						<div className="relative h-3.5 bg-surface-container">
							{(rotation.stints[player.id] ?? []).map((stint) => (
								<u
									key={stint.from}
									className="absolute top-0 block h-full bg-navy no-underline dark:bg-on-surface"
									style={{
										left: at(stint.from),
										width: `${((stint.to - stint.from) / Math.max(1, rotation.length)) * 100}%`,
									}}
								/>
							))}
						</div>
					</div>
				))}
			</div>
			<figcaption className="flex flex-wrap gap-3 text-sm text-text-light">
				<span className="flex items-center gap-1.5">
					<i className="size-3 rounded-full bg-status-success-text" />
					{t("coach.report.goalFor")}
				</span>
				<span className="flex items-center gap-1.5">
					<i className="size-3 rounded-full bg-primary" />
					{t("coach.report.goalAgainst")}
				</span>
			</figcaption>
		</figure>
	);
}
