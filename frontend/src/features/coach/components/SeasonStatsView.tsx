import { type SortableColumn, SortableTable } from "@/components/table/SortableTable";
import { t } from "@/i18n";
import { per40, percent, type SeasonPlayer, type SeasonTotals } from "../live/seasonStats";
import { type PlayerFace, PlayerName } from "./PlayerName";

interface SeasonStatsViewProps {
	readonly totals: SeasonTotals;
	readonly players: readonly SeasonPlayer[];
	readonly teamName: string;
	/** Who each player id is; unknown ids (guests) are shown as such. */
	readonly names: ReadonlyMap<string, PlayerFace>;
	/** False for the youngest: no record, no scorers, no win percentage. */
	readonly competitive?: boolean;
}

const minutes = (seconds: number) => (seconds === 0 ? "" : String(Math.round(seconds / 60)));

/** Goals per shot as "25%", or a dash with no shots. */
const rate = (goals: number, shots: number) => {
	const value = percent(goals, shots);
	return value == null ? "–" : `${value}%`;
};

/** A plain count, left blank at zero so the table reads at a glance. */
const count = (
	key: string,
	label: string,
	value: (p: SeasonPlayer) => number,
): SortableColumn<SeasonPlayer> => ({ key, label, value, render: (p) => value(p) || "" });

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

	const columns: SortableColumn<SeasonPlayer>[] = [
		{
			key: "name",
			label: t("coach.stats.player"),
			value: (p) => names.get(p.athleteId)?.name ?? t("coach.season.guest"),
			render: (p) => (
				<PlayerName player={names.get(p.athleteId)} unknown={t("coach.season.guest")} />
			),
		},
		count("games", t("coach.season.gamesShort"), (p) => p.games),
		{
			key: "minutes",
			label: t("coach.effort.minutes"),
			value: (p) => p.seconds,
			render: (p) => minutes(p.seconds),
		},
		...(anyInGoal
			? [
					{
						key: "inGoal",
						label: t("coach.stats.inGoal"),
						value: (p: SeasonPlayer) => p.secondsInGoal,
						render: (p: SeasonPlayer) => minutes(p.secondsInGoal),
					},
				]
			: []),
		...(competitive
			? [
					count("goals", t("coach.live.statGoals"), (p) => p.goals),
					{
						key: "per40",
						label: t("coach.season.goalsPer40"),
						value: (p: SeasonPlayer) => (p.goals ? (per40(p.goals, p.seconds) ?? 0) : 0),
						render: (p: SeasonPlayer) =>
							p.goals ? per40(p.goals, p.seconds)?.toLocaleString("pt-PT") : "",
					},
				]
			: []),
		count("fouls", t("coach.live.statFouls"), (p) => p.fouls),
		count("yellows", t("coach.stats.yellowShort"), (p) => p.yellows),
		count("reds", t("coach.stats.redShort"), (p) => p.reds),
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
					<SortableTable
						label={t("coach.season.players")}
						rows={players}
						rowKey={(p) => p.athleteId}
						sortBy="minutes"
						columns={columns}
					/>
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
