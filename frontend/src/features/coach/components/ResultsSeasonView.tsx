import { type SortableColumn, SortableTable } from "@/components/table/SortableTable";
import { t } from "@/i18n";
import type { ResultsPlayer, ResultsTotals } from "../live/resultsSeason";
import { type PlayerFace, PlayerName } from "./PlayerName";
import { Tile } from "./SeasonStatsView";

interface ResultsSeasonViewProps {
	readonly totals: ResultsTotals;
	readonly players: readonly ResultsPlayer[];
	/** Who each player id is. */
	readonly names: ReadonlyMap<string, PlayerFace>;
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
	const columns: SortableColumn<ResultsPlayer>[] = [
		{
			key: "name",
			label: t("coach.stats.player"),
			value: (p) => names.get(p.athleteId)?.name ?? t("coach.season.formerPlayer"),
			render: (p) => (
				<PlayerName player={names.get(p.athleteId)} unknown={t("coach.season.formerPlayer")} />
			),
		},
		{ key: "calledUp", label: t("coach.season.calledUp"), value: (p) => p.calledUp },
		{
			key: "played",
			label: t("coach.season.played"),
			value: (p) => p.played,
			render: (p) => p.played || "",
		},
	];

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
					<SortableTable
						label={t("coach.season.players")}
						rows={players}
						rowKey={(p) => p.athleteId}
						sortBy="played"
						columns={columns}
					/>
				</section>
			)}
		</div>
	);
}
