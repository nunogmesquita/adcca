import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { per40, percent, type SeasonPlayer, type SeasonTotals } from "../live/seasonStats";

interface SeasonStatsViewProps {
	readonly totals: SeasonTotals;
	readonly players: readonly SeasonPlayer[];
	readonly teamName: string;
	/** Name and shirt number for a player id; unknown ids (guests) are shown as such. */
	readonly names: ReadonlyMap<string, { name: string; jerseyNumber: number | null }>;
	/** False for the youngest: no record, no scorers, no win percentage. */
	readonly competitive?: boolean;
}

const minutes = (seconds: number) => (seconds === 0 ? "" : String(Math.round(seconds / 60)));

/** Goals per shot as "25%", or a dash with no shots. */
const rate = (goals: number, shots: number) => {
	const value = percent(goals, shots);
	return value == null ? "–" : `${value}%`;
};

/** The season so far: results, the team's totals against what it conceded, and each player. */
export function SeasonStatsView({
	totals,
	players,
	teamName,
	names,
	competitive = true,
}: SeasonStatsViewProps) {
	const anyInGoal = players.some((p) => p.secondsInGoal > 0);
	const rows: [string, number | string, number | string][] = [
		[t("coach.live.statGoals"), totals.goalsFor, totals.goalsAgainst],
		[t("coach.live.statShots"), totals.us.shots, totals.them.shots],
		[t("coach.live.statOnTarget"), totals.us.onTarget, totals.them.onTarget],
		[t("coach.live.statCorners"), totals.us.corners, totals.them.corners],
		[t("coach.live.statFouls"), totals.us.fouls, totals.them.fouls],
		[t("coach.live.statYellows"), totals.us.yellows, totals.them.yellows],
		[t("coach.live.statReds"), totals.us.reds, totals.them.reds],
		[
			t("coach.live.statConversionPct"),
			rate(totals.goalsFor, totals.us.shots),
			rate(totals.goalsAgainst, totals.them.shots),
		],
	];

	return (
		<div className="space-y-6">
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<Tile label={t("coach.season.games")} value={String(totals.games)} />
				{competitive && (
					<Tile
						label={t("coach.season.record")}
						value={`${totals.wins}-${totals.draws}-${totals.losses}`}
					/>
				)}
				<Tile label={t("coach.season.goalsFor")} value={String(totals.goalsFor)} />
				<Tile label={t("coach.season.goalsAgainst")} value={String(totals.goalsAgainst)} />
			</div>

			<section aria-label={t("coach.season.team")}>
				<h3 className="mb-2 text-sm font-semibold text-on-surface">{t("coach.season.team")}</h3>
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
									{t("coach.season.opponents")}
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
			</section>

			{players.length > 0 && (
				<section aria-label={t("coach.season.players")}>
					<h3 className="mb-2 text-sm font-semibold text-on-surface">
						{t("coach.season.players")}
					</h3>
					<div className="overflow-x-auto rounded-lg border border-border bg-surface">
						<table className="w-full text-start text-sm">
							<thead className="bg-surface-container text-xs text-text-light">
								<tr>
									<th className="px-3 py-2 font-medium">{t("coach.stats.player")}</th>
									<th className="px-2 py-2 text-center font-medium">
										{t("coach.season.gamesShort")}
									</th>
									<th className="px-2 py-2 text-center font-medium">{t("coach.effort.minutes")}</th>
									{anyInGoal && (
										<th className="px-2 py-2 text-center font-medium">{t("coach.stats.inGoal")}</th>
									)}
									{competitive && (
										<>
											<th className="px-2 py-2 text-center font-medium">
												{t("coach.live.statGoals")}
											</th>
											<th className="px-2 py-2 text-center font-medium">
												{t("coach.season.goalsPer40")}
											</th>
										</>
									)}
									<th className="px-2 py-2 text-center font-medium">{t("coach.live.statFouls")}</th>
									<th className="px-2 py-2 text-center font-medium">
										{t("coach.stats.yellowShort")}
									</th>
									<th className="px-2 py-2 text-center font-medium">{t("coach.stats.redShort")}</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{players.map((p) => {
									const known = names.get(p.athleteId);
									return (
										<tr key={p.athleteId}>
											<th scope="row" className="px-3 py-2 font-medium text-on-surface">
												{known
													? `${known.jerseyNumber ?? ""} ${shortName(known.name)}`.trim()
													: t("coach.season.guest")}
											</th>
											<td className="px-2 py-2 text-center tabular-nums">{p.games || ""}</td>
											<td className="px-2 py-2 text-center tabular-nums">{minutes(p.seconds)}</td>
											{anyInGoal && (
												<td className="px-2 py-2 text-center tabular-nums">
													{minutes(p.secondsInGoal)}
												</td>
											)}
											{competitive && (
												<>
													<td className="px-2 py-2 text-center font-semibold tabular-nums">
														{p.goals || ""}
													</td>
													<td className="px-2 py-2 text-center tabular-nums">
														{p.goals ? per40(p.goals, p.seconds)?.toLocaleString("pt-PT") : ""}
													</td>
												</>
											)}
											<td className="px-2 py-2 text-center tabular-nums">{p.fouls || ""}</td>
											<td className="px-2 py-2 text-center tabular-nums">{p.yellows || ""}</td>
											<td className="px-2 py-2 text-center tabular-nums">{p.reds || ""}</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				</section>
			)}
		</div>
	);
}

/** One number of the season, large, with what it counts. */
export function Tile({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div className="rounded-xl border border-border bg-surface p-4">
			<p className="font-display text-3xl leading-none tabular-nums text-on-surface">{value}</p>
			<p className="mt-1 text-xs text-text-light">{label}</p>
		</div>
	);
}
