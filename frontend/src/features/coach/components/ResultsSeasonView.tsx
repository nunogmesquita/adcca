import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import type { ResultsPlayer, ResultsTotals } from "../live/resultsSeason";
import { Tile } from "./SeasonStatsView";

interface ResultsSeasonViewProps {
	readonly totals: ResultsTotals;
	readonly players: readonly ResultsPlayer[];
	/** Name and shirt number for a player id. */
	readonly names: ReadonlyMap<string, { name: string; jerseyNumber: number | null }>;
	/** False for the youngest: no record. */
	readonly competitive?: boolean;
}

/** A season told by its typed results: the record, sets and points each way, and each player. */
export function ResultsSeasonView({
	totals,
	players,
	names,
	competitive = true,
}: ResultsSeasonViewProps) {
	return (
		<div className="space-y-6">
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<Tile label={t("coach.season.games")} value={String(totals.games)} />
				{competitive && (
					<Tile label={t("coach.season.recordWL")} value={`${totals.wins}-${totals.losses}`} />
				)}
				<Tile label={t("coach.season.sets")} value={`${totals.setsWon}-${totals.setsLost}`} />
				<Tile
					label={t("coach.season.points")}
					value={`${totals.pointsFor}-${totals.pointsAgainst}`}
				/>
			</div>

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
										{t("coach.season.calledUp")}
									</th>
									<th className="px-2 py-2 text-center font-medium">{t("coach.season.played")}</th>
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
													: t("coach.season.formerPlayer")}
											</th>
											<td className="px-2 py-2 text-center tabular-nums">{p.calledUp}</td>
											<td className="px-2 py-2 text-center tabular-nums">{p.played || ""}</td>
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
