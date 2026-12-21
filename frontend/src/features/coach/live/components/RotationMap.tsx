import { useState } from "react";
import { t } from "@/i18n";
import { formatClock } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";
import type { Rotation } from "../matchReport";

interface RotationMapProps {
	readonly rotation: Rotation;
	readonly players: readonly LivePlayer[];
	/** Game second of half-time, to mark on the axis. */
	readonly halfTime: number;
}

const TICK_SECONDS = 5 * 60;

/** A game second as the coach reads it: the half and the clock in it. An end on the break is the first half's. */
export function halfClock(second: number, halfTime: number, end = false): string {
	return second < halfTime || (end && second === halfTime)
		? t("coach.report.atHalf", { half: "1", time: formatClock(second) })
		: t("coach.report.atHalf", { half: "2", time: formatClock(second - halfTime) });
}

/** The 5-minute marks of each half, as game seconds with the clock they show. */
export function ticksOf(length: number, halfTime: number): { at: number; label: string }[] {
	const ticks: { at: number; label: string }[] = [];
	for (let s = 0; s < Math.min(length, halfTime); s += TICK_SECONDS) {
		ticks.push({ at: s, label: String(s / 60) });
	}
	// The second half's 0 is the break, which has its own mark.
	for (let s = TICK_SECONDS; halfTime + s <= length; s += TICK_SECONDS) {
		ticks.push({ at: halfTime + s, label: String(s / 60) });
	}
	return ticks;
}

/**
 * Each player's stints against the goals scored and conceded, over the whole game, with the
 * half-time break and 5-minute marks. Pointing at (or tapping) a stint, a name or a goal says
 * what it is underneath.
 */
export function RotationMap({ rotation, players, halfTime }: RotationMapProps) {
	const [said, setSaid] = useState<string | null>(null);
	const at = (second: number) => `${rotation.length > 0 ? (second / rotation.length) * 100 : 0}%`;
	const byId = new Map(players.map((p) => [p.id, p]));
	const rows = [...players].sort(
		(a, b) => (rotation.stints[b.id]?.length ? 1 : 0) - (rotation.stints[a.id]?.length ? 1 : 0),
	);
	const hasSecondHalf = halfTime < rotation.length;
	const say = (text: string) => ({
		"aria-label": text,
		title: text,
		onMouseEnter: () => setSaid(text),
		onFocus: () => setSaid(text),
		onClick: () => setSaid(text),
	});
	const goalText = (goal: Rotation["goals"][number]) => {
		const scorer = goal.athleteId ? byId.get(goal.athleteId) : undefined;
		const side = t(goal.team === "US" ? "coach.report.goalFor" : "coach.report.goalAgainst");
		return [side, halfClock(goal.at, halfTime), scorer && playerLabel(scorer)]
			.filter(Boolean)
			.join(" · ");
	};
	const totalOf = (id: string) =>
		(rotation.stints[id] ?? []).reduce((sum, stint) => sum + (stint.to - stint.from), 0);

	return (
		<figure aria-label={t("coach.report.rotation")} className="m-0 space-y-1 overflow-x-auto">
			<div className="min-w-[520px] space-y-1">
				<div className="grid grid-cols-[110px_minmax(0,1fr)] items-end gap-2 text-xs text-text-light">
					<span />
					<div className="relative h-4">
						<span className="absolute left-0">{t("coach.live.half1")}</span>
						{hasSecondHalf && (
							<span className="absolute" style={{ left: at(halfTime) }}>
								<span className="pl-1">{t("coach.live.half2")}</span>
							</span>
						)}
					</div>
				</div>
				<div className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2">
					<span />
					<div className="relative h-5 bg-surface-container">
						{hasSecondHalf && <HalfTimeLine left={at(halfTime)} />}
						{rotation.goals.map((goal) => (
							<button
								type="button"
								key={`${goal.at}-${goal.team}-${goal.athleteId}`}
								{...say(goalText(goal))}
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
						<button
							type="button"
							{...say(
								t("coach.report.playedTotal", {
									name: playerLabel(player),
									time: formatClock(totalOf(player.id)),
								}),
							)}
							className="truncate text-left text-on-surface"
						>
							{playerLabel(player)}
						</button>
						<div className="relative h-3.5 bg-surface-container">
							{hasSecondHalf && <HalfTimeLine left={at(halfTime)} />}
							{(rotation.injuries ?? [])
								.filter((injury) => injury.athleteId === player.id)
								.map((injury) => (
									<button
										type="button"
										key={`injury-${injury.at}`}
										{...say(t("coach.report.injuredAt", { time: halfClock(injury.at, halfTime) }))}
										className="absolute -top-0.5 z-10 grid size-4.5 -translate-x-1/2 place-items-center rounded-full bg-status-danger-text text-[10px] font-bold text-white"
										style={{ left: at(injury.at) }}
									>
										+
									</button>
								))}
							{(rotation.stints[player.id] ?? []).map((stint) => (
								<button
									type="button"
									key={stint.from}
									{...say(
										t("coach.report.stint", {
											in: halfClock(stint.from, halfTime),
											out: halfClock(stint.to, halfTime, true),
											time: formatClock(stint.to - stint.from),
										}),
									)}
									className="absolute top-0 block h-full bg-navy-fill"
									style={{
										left: at(stint.from),
										width: `${((stint.to - stint.from) / Math.max(1, rotation.length)) * 100}%`,
									}}
								/>
							))}
						</div>
					</div>
				))}
				<div className="grid grid-cols-[110px_minmax(0,1fr)] gap-2 text-[11px] text-text-light">
					<span />
					<div aria-hidden="true" className="relative h-4">
						{ticksOf(rotation.length, halfTime).map((tick) => (
							<span
								key={tick.at}
								className="absolute -translate-x-1/2 tabular-nums"
								style={{ left: at(tick.at) }}
							>
								{tick.label}
							</span>
						))}
					</div>
				</div>
			</div>
			<p aria-live="polite" className="min-h-5 text-sm text-on-surface">
				{said}
			</p>
			<figcaption className="flex flex-wrap gap-3 text-sm text-text-light">
				<span className="flex items-center gap-1.5">
					<i className="size-3 rounded-full bg-status-success-text" />
					{t("coach.report.goalFor")}
				</span>
				<span className="flex items-center gap-1.5">
					<i className="size-3 rounded-full bg-primary" />
					{t("coach.report.goalAgainst")}
				</span>
				<span className="flex items-center gap-1.5">
					<i className="h-3 w-1.5 bg-on-surface/40" />
					{t("coach.live.halfTime")}
				</span>
			</figcaption>
		</figure>
	);
}

/** The half-time break across a row: a band the stints and goals sit over. */
function HalfTimeLine({ left }: { readonly left: string }) {
	return (
		<i
			aria-hidden="true"
			className="absolute top-0 h-full w-1.5 -translate-x-1/2 bg-on-surface/40"
			style={{ left }}
		/>
	);
}
