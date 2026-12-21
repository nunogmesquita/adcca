import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ClubCrest } from "@/features/games/components/ClubCrest";
import { t } from "@/i18n";
import { formatClock, foulLevel, type Phase, type Team } from "../liveGame";

interface LiveScoreboardProps {
	readonly teamName: string;
	readonly opponent: string;
	/** The opponent's crest, or its initials when the club has none. */
	readonly opponentCrest?: { initials: string; crestUrl: string | null };
	readonly score: { us: number; them: number };
	readonly half: 1 | 2;
	readonly phase: Phase;
	/** The clock of the half, in seconds. */
	readonly seconds: number;
	readonly halfMinutes: number;
	/** Teams playing short, with the time left; null when the penalty ends with a goal only. */
	readonly penalties: readonly { team: Team; secondsLeft: number }[];
	readonly fouls: { us: number; them: number };
	/** A team on five fouls or more: the next one has no wall. */
	readonly noWall: { us: boolean; them: boolean };
	/** Whether this device may start and stop the clock. */
	readonly canControl: boolean;
	readonly onKickoff: () => void;
	readonly onPause: () => void;
	readonly onResume: () => void;
	readonly onEndHalf: () => void;
	readonly onSecondHalf: () => void;
	readonly onFinish: () => void;
}

const phaseLabel = (phase: Phase, half: 1 | 2) => {
	if (phase === "not_started") return t("coach.live.notStarted");
	if (phase === "half_time") return t("coach.live.halfTime");
	if (phase === "finished") return t("coach.live.finished");
	return half === 1 ? t("coach.live.half1") : t("coach.live.half2");
};

/** Fouls in the half: grey, amber one short of the limit, red at it. */
const FOUL_BADGE = { ok: "gray", warning: "amber", limit: "red" } as const;

/** The score, the clock and its controls, and what the referee's table would show: fouls and penalties. */
export function LiveScoreboard(props: LiveScoreboardProps) {
	const { phase, half, canControl } = props;
	const over = props.seconds >= props.halfMinutes * 60;
	const teamLabel = (team: Team) => (team === "US" ? props.teamName : props.opponent);

	return (
		<section aria-label={t("coach.live.title")} className="rounded-xl bg-navy-panel p-4 text-white">
			<div className="flex items-center justify-between gap-3">
				<div className="flex min-w-0 flex-1 items-center gap-2">
					<ClubCrest ours name={props.teamName} initials="" size="lg" onDark />
					<p className="min-w-0 truncate text-sm font-semibold uppercase tracking-wide">
						{props.teamName}
					</p>
				</div>
				<p
					className="font-display text-5xl leading-none tabular-nums"
					role="img"
					aria-label={`${props.score.us} - ${props.score.them}`}
				>
					{props.score.us} – {props.score.them}
				</p>
				<div className="flex min-w-0 flex-1 items-center justify-end gap-2">
					<p className="min-w-0 truncate text-right text-sm font-semibold uppercase tracking-wide">
						{props.opponent}
					</p>
					{props.opponentCrest && (
						<ClubCrest
							name={props.opponent}
							initials={props.opponentCrest.initials}
							crestUrl={props.opponentCrest.crestUrl}
							size="lg"
							onDark
						/>
					)}
				</div>
			</div>

			<div className="mt-3 text-center">
				<p className="text-xs text-white/70">{phaseLabel(phase, half)}</p>
				<p
					className={`font-display text-6xl leading-none tabular-nums ${over && phase === "running" ? "text-secondary" : ""}`}
					role="timer"
					aria-label={formatClock(props.seconds)}
				>
					{formatClock(props.seconds)}
				</p>
			</div>

			<div className="mt-3 flex flex-wrap justify-center gap-2">
				{phase === "not_started" && (
					<Button onClick={props.onKickoff} disabled={!canControl}>
						{t("coach.live.start")}
					</Button>
				)}
				{phase === "running" && (
					<Button
						variant="outline"
						onClick={props.onPause}
						disabled={!canControl}
						className="!border-white/40 !bg-transparent !text-white hover:!bg-white/10"
					>
						{t("coach.live.pause")}
					</Button>
				)}
				{phase === "paused" && (
					<Button onClick={props.onResume} disabled={!canControl}>
						{t("coach.live.resume")}
					</Button>
				)}
				{(phase === "running" || phase === "paused") && half === 1 && (
					<Button
						variant="outline"
						onClick={props.onEndHalf}
						disabled={!canControl}
						className="!border-white/40 !bg-transparent !text-white hover:!bg-white/10"
					>
						{t("coach.live.endHalf")}
					</Button>
				)}
				{(phase === "running" || phase === "paused") && half === 2 && (
					<Button
						variant="outline"
						onClick={props.onFinish}
						disabled={!canControl}
						className="!border-white/40 !bg-transparent !text-white hover:!bg-white/10"
					>
						{t("coach.live.finish")}
					</Button>
				)}
				{phase === "half_time" && half === 1 && (
					<Button onClick={props.onSecondHalf} disabled={!canControl}>
						{t("coach.live.startSecondHalf")}
					</Button>
				)}
				{phase === "half_time" && half === 2 && (
					<Button onClick={props.onFinish} disabled={!canControl}>
						{t("coach.live.finish")}
					</Button>
				)}
			</div>

			<div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
				<Badge variant={FOUL_BADGE[foulLevel(props.fouls.us)]}>
					{t("coach.live.fouls", { team: props.teamName, count: String(props.fouls.us) })}
				</Badge>
				<Badge variant={FOUL_BADGE[foulLevel(props.fouls.them)]}>
					{t("coach.live.fouls", { team: props.opponent, count: String(props.fouls.them) })}
				</Badge>
				{props.penalties.map((p, i) => (
					// Penalties have no id; their order is stable while they are being served.
					// biome-ignore lint/suspicious/noArrayIndexKey: see above
					<Badge key={`${p.team}-${i}`} variant="amber">
						{t("coach.live.penaltyLeft", {
							team: teamLabel(p.team),
							time: formatClock(Math.ceil(p.secondsLeft)),
						})}
					</Badge>
				))}
			</div>
			{(props.noWall.us || props.noWall.them) && (
				<p role="status" className="mt-2 text-center text-xs text-secondary">
					{props.noWall.us && t("coach.live.noWall", { team: props.teamName })}
					{props.noWall.us && props.noWall.them && " "}
					{props.noWall.them && t("coach.live.noWall", { team: props.opponent })}
				</p>
			)}
		</section>
	);
}
