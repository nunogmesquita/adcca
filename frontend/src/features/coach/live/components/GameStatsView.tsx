import { useState } from "react";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { GOAL_TYPES, type LiveEvent, type Team, TRANSITIONS } from "../liveGame";
import type { LivePlayer } from "../livePlayers";
import { INTERVAL_EVENTS, intervalCounts, type PlayerLine, statsOf } from "../liveStats";
import { type StatOverrides, timeoutCount, withOverrides } from "../statOverrides";
import { PlayerFace } from "./PlayerFace";

type Scope = "game" | "h1" | "h2";

interface GameStatsViewProps {
	readonly events: readonly LiveEvent[];
	readonly teamName: string;
	readonly opponent: string;
	readonly halfMinutes: number;
	/** Our players with what they did; left out when players were not recorded. */
	readonly players?: readonly PlayerLine[];
	readonly playerNames?: readonly LivePlayer[];
	/** Team totals corrected after the game; they replace the counted ones in the totals. */
	readonly overrides?: StatOverrides;
}

const pct = (v: number | null) => (v == null ? "–" : `${v}%`);
const minutes = (seconds: number) => (seconds === 0 ? "" : String(Math.round(seconds / 60)));

/** The game's statistics: totals or a half side by side, goal and transition types, 5-minute slices, players. */
export function GameStatsView({
	events,
	teamName,
	opponent,
	halfMinutes,
	players,
	playerNames = [],
	overrides = {},
}: GameStatsViewProps) {
	const [scope, setScope] = useState<Scope>("game");
	const stats = withOverrides(statsOf(events), overrides);
	const anyInGoal = players?.some((line) => line.secondsInGoal > 0) ?? false;
	const names = new Map(playerNames.map((p) => [p.id, p]));

	const half = scope === "h1" ? 1 : 2;
	const rows: [string, string | number, string | number][] =
		scope === "game"
			? [
					[t("coach.live.statGoals"), stats.us.goals, stats.them.goals],
					[t("coach.live.statShots"), stats.us.shots, stats.them.shots],
					[t("coach.live.statOnTarget"), stats.us.onTarget, stats.them.onTarget],
					[t("coach.live.statCorners"), stats.us.corners, stats.them.corners],
					[t("coach.live.statFouls"), stats.us.fouls, stats.them.fouls],
					[t("coach.live.statYellows"), stats.us.yellows, stats.them.yellows],
					[t("coach.live.statReds"), stats.us.reds, stats.them.reds],
					[
						t("coach.live.statTimeouts"),
						overrides["US.TIMEOUTS"] != null
							? timeoutCount(stats.us, "US", overrides)
							: stats.us.timeouts.map((x) => `P${x.half}: ${x.minute}'`).join(", ") || "—",
						overrides["THEM.TIMEOUTS"] != null
							? timeoutCount(stats.them, "THEM", overrides)
							: stats.them.timeouts.map((x) => `P${x.half}: ${x.minute}'`).join(", ") || "—",
					],
					[t("coach.live.statTransitions"), stats.us.transitions, stats.them.transitions],
					[t("coach.live.statOnTargetPct"), pct(stats.us.onTargetPct), pct(stats.them.onTargetPct)],
					[
						t("coach.live.statConversionPct"),
						pct(stats.us.conversionPct),
						pct(stats.them.conversionPct),
					],
				]
			: [
					[t("coach.live.statGoals"), stats.byHalf[half].us.goals, stats.byHalf[half].them.goals],
					[t("coach.live.statShots"), stats.byHalf[half].us.shots, stats.byHalf[half].them.shots],
					[
						t("coach.live.statCorners"),
						stats.byHalf[half].us.corners,
						stats.byHalf[half].them.corners,
					],
					[t("coach.live.statFouls"), stats.byHalf[half].us.fouls, stats.byHalf[half].them.fouls],
				];

	const breakdown = (
		title: string,
		keys: readonly string[],
		us: Record<string, number>,
		them: Record<string, number>,
	) => {
		const present = keys.filter((k) => (us[k] ?? 0) > 0 || (them[k] ?? 0) > 0);
		if (present.length === 0) return null;
		return (
			<section aria-label={title}>
				<h3 className="mb-2 text-sm font-semibold text-on-surface">{title}</h3>
				<StatTable
					rows={present.map((k) => [
						t(`coach.live.outcome.${k as "JOGADA"}`),
						us[k] ?? 0,
						them[k] ?? 0,
					])}
					teamName={teamName}
					opponent={opponent}
				/>
			</section>
		);
	};

	return (
		<div className="space-y-5">
			<ChipGroup<Scope>
				legend={t("coach.live.stats")}
				hideLegend
				name="stats-scope"
				options={[
					{ value: "game", label: t("coach.live.gameTotal") },
					{ value: "h1", label: t("coach.live.half1Short") },
					{ value: "h2", label: t("coach.live.half2Short") },
				]}
				value={scope}
				onChange={setScope}
			/>
			<StatTable rows={rows} teamName={teamName} opponent={opponent} />
			{scope === "game" && Object.keys(overrides).length > 0 && (
				<p className="text-xs text-text-light">{t("coach.stats.someCorrected")}</p>
			)}

			{scope === "game" && (
				<>
					{breakdown(
						t("coach.stats.goalTypes"),
						GOAL_TYPES,
						stats.us.goalTypes,
						stats.them.goalTypes,
					)}
					{breakdown(
						t("coach.stats.transitions"),
						TRANSITIONS,
						stats.us.transitionTypes,
						stats.them.transitionTypes,
					)}
					<Intervals
						events={events}
						teamName={teamName}
						opponent={opponent}
						halfMinutes={halfMinutes}
					/>
					{players && players.length > 0 && (
						<section aria-label={t("coach.stats.players")}>
							<h3 className="mb-2 text-sm font-semibold text-on-surface">
								{t("coach.stats.players")}
							</h3>
							<div className="overflow-x-auto rounded-lg border border-border bg-surface">
								<table className="w-full text-start text-sm">
									<thead className="bg-surface-container text-xs text-text-light">
										<tr>
											<th className="px-3 py-2 font-medium">{t("coach.stats.player")}</th>
											<th className="px-2 py-2 text-center font-medium">
												{t("coach.stats.minP1")}
											</th>
											<th className="px-2 py-2 text-center font-medium">
												{t("coach.stats.minP2")}
											</th>
											<th className="px-2 py-2 text-center font-medium">
												{t("coach.stats.minTotal")}
											</th>
											{anyInGoal && (
												<th className="px-2 py-2 text-center font-medium">
													{t("coach.stats.inGoal")}
												</th>
											)}
											<th className="px-2 py-2 text-center font-medium">
												{t("coach.live.statGoals")}
											</th>
											<th className="px-2 py-2 text-center font-medium">
												{t("coach.live.statFouls")}
											</th>
											<th className="px-2 py-2 text-center font-medium">
												{t("coach.stats.yellowShort")}
											</th>
											<th className="px-2 py-2 text-center font-medium">
												{t("coach.stats.redShort")}
											</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{players.map((line) => {
											const player = names.get(line.athleteId);
											return (
												<tr key={line.athleteId}>
													<th scope="row" className="px-3 py-2 font-medium text-on-surface">
														{player ? (
															<span className="flex items-center gap-2">
																<PlayerFace player={player} size="xxs" />
																{`${player.jerseyNumber ?? ""} ${shortName(player.name)}`.trim()}
															</span>
														) : (
															line.athleteId
														)}
													</th>
													<td className="px-2 py-2 text-center tabular-nums">
														{minutes(line.secondsH1)}
													</td>
													<td className="px-2 py-2 text-center tabular-nums">
														{minutes(line.secondsH2)}
													</td>
													<td className="px-2 py-2 text-center font-semibold tabular-nums">
														{minutes(line.secondsTotal)}
													</td>
													{anyInGoal && (
														<td className="px-2 py-2 text-center tabular-nums">
															{minutes(line.secondsInGoal)}
														</td>
													)}
													<td className="px-2 py-2 text-center tabular-nums">{line.goals || ""}</td>
													<td className="px-2 py-2 text-center tabular-nums">{line.fouls || ""}</td>
													<td className="px-2 py-2 text-center tabular-nums">
														{line.yellows || ""}
													</td>
													<td className="px-2 py-2 text-center tabular-nums">{line.reds || ""}</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						</section>
					)}
				</>
			)}
		</div>
	);
}

function StatTable({
	rows,
	teamName,
	opponent,
}: Readonly<{
	rows: readonly [string, string | number, string | number][];
	teamName: string;
	opponent: string;
}>) {
	return (
		<div className="overflow-x-auto rounded-lg border border-border bg-surface">
			<table className="w-full text-sm">
				<thead className="bg-surface-container text-xs">
					<tr>
						<th
							scope="col"
							className="w-1/3 px-3 py-2 text-center font-semibold text-status-success-text"
						>
							{teamName}
						</th>
						<th scope="col" className="px-3 py-2" />
						<th
							scope="col"
							className="w-1/3 px-3 py-2 text-center font-semibold text-status-danger-text"
						>
							{opponent}
						</th>
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{rows.map(([label, us, them]) => (
						<tr key={label}>
							<td className="px-3 py-2 text-center font-semibold tabular-nums">{us}</td>
							<th scope="row" className="px-3 py-2 text-center font-normal text-text-light">
								{label}
							</th>
							<td className="px-3 py-2 text-center font-semibold tabular-nums">{them}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

function Intervals({
	events,
	teamName,
	opponent,
	halfMinutes,
}: Readonly<Pick<GameStatsViewProps, "events" | "teamName" | "opponent" | "halfMinutes">>) {
	const kinds = INTERVAL_EVENTS;
	const labels = Array.from(
		{ length: Math.ceil(halfMinutes / 5) },
		(_, i) => `${i * 5}-${Math.min((i + 1) * 5, halfMinutes)}'`,
	);
	return (
		<section aria-label={t("coach.stats.intervals")} className="space-y-3">
			<h3 className="text-sm font-semibold text-on-surface">{t("coach.stats.intervals")}</h3>
			{([1, 2] as const).map((h) => (
				<div key={h} className="overflow-x-auto rounded-lg border border-border bg-surface">
					<table className="w-full text-xs">
						<caption className="bg-surface-container px-3 py-1.5 text-start font-semibold">
							{t(h === 1 ? "coach.live.half1Short" : "coach.live.half2Short")}
						</caption>
						<thead className="text-text-light">
							<tr>
								<th className="px-3 py-1.5 text-start font-medium" />
								{labels.map((label) => (
									<th key={`${h}-${label}`} className="px-2 py-1.5 text-center font-medium">
										{label}
									</th>
								))}
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{(["US", "THEM"] as Team[]).flatMap((team) =>
								kinds.map((kind) => (
									<tr key={`${team}-${kind}`}>
										<th
											scope="row"
											className={`px-3 py-1.5 text-start font-medium ${team === "US" ? "text-status-success-text" : "text-status-danger-text"}`}
										>
											{team === "US" ? teamName : opponent} · {t(`coach.live.event.${kind}`)}
										</th>
										{intervalCounts(events, kind, team, h, halfMinutes).map((n, i) => (
											<td
												key={`${team}-${kind}-${h}-${labels[i]}`}
												className="px-2 py-1.5 text-center tabular-nums"
											>
												{n || ""}
											</td>
										))}
									</tr>
								)),
							)}
						</tbody>
					</table>
				</div>
			))}
		</section>
	);
}
