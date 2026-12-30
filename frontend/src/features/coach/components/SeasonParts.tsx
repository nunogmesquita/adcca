import { type SortableColumn, SortableTable } from "@/components/table/SortableTable";
import { t } from "@/i18n";

/** One number of the season, large, with what it counts. */
export function Tile({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div className="rounded-xl border border-border bg-surface p-4">
			<p className="font-display text-3xl leading-none tabular-nums text-on-surface">{value}</p>
			<p className="mt-1 text-xs text-text-light">{label}</p>
		</div>
	);
}

interface SeasonPlayersProps<Player> {
	readonly players: readonly Player[];
	readonly columns: readonly SortableColumn<Player>[];
	/** The column the table starts sorted by. */
	readonly sortBy: string;
}

/** The season player by player; nothing while there are none. */
export function SeasonPlayers<Player extends { readonly athleteId: string }>({
	players,
	columns,
	sortBy,
}: SeasonPlayersProps<Player>) {
	if (players.length === 0) return null;
	const title = t("coach.season.players");
	return (
		<section aria-label={title}>
			<h3 className="mb-2 text-sm font-semibold text-on-surface">{title}</h3>
			<SortableTable
				label={title}
				rows={players}
				rowKey={(p) => p.athleteId}
				sortBy={sortBy}
				columns={columns}
			/>
		</section>
	);
}
