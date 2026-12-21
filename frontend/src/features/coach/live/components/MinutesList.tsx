import { t } from "@/i18n";
import { formatClock } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";
import { PlayerFace } from "./PlayerFace";

export interface MinutesRow {
	readonly player: LivePlayer;
	/** Seconds on court in the half just played, or in each half and then the total. */
	readonly seconds: readonly number[];
	readonly sentOff?: boolean;
	readonly injured?: boolean;
}

interface MinutesListProps {
	readonly title: string;
	readonly rows: readonly MinutesRow[];
	/** Column headings when there is more than one number per player (1.ª, 2.ª, total). */
	readonly columns?: readonly string[];
}

/**
 * Every called-up player with a bar and their minutes, least played first so the coach sees who
 * still needs time; anyone not on yet is on top, in red.
 */
export function MinutesList({ title, rows, columns }: MinutesListProps) {
	const last = (row: MinutesRow) => row.seconds[row.seconds.length - 1] ?? 0;
	const sorted = [...rows].sort((a, b) => last(a) - last(b));
	const most = Math.max(1, ...rows.map(last));
	const wide = (columns?.length ?? 1) > 1;
	const grid = wide
		? "grid-cols-[minmax(0,140px)_minmax(0,1fr)_repeat(3,44px)]"
		: "grid-cols-[minmax(0,140px)_minmax(0,1fr)_44px]";

	return (
		<section className="rounded-lg border border-border bg-surface p-3.5">
			<h3 className="mb-1 text-base font-semibold text-on-surface">{title}</h3>
			{wide && (
				<div className={`grid ${grid} gap-2 text-xs text-text-light`}>
					<span />
					<span />
					{columns?.map((column) => (
						<span key={column} className="text-right">
							{column}
						</span>
					))}
				</div>
			)}
			<ul>
				{sorted.map((row) => {
					const total = last(row);
					const none = total === 0;
					return (
						<li key={row.player.id} className={`grid ${grid} items-center gap-2 py-1 text-sm`}>
							<span className="flex min-w-0 items-center gap-1.5">
								<PlayerFace player={row.player} size="xxs" />
								<span
									className={`truncate ${none ? "font-semibold text-status-danger-text" : "text-on-surface"}`}
								>
									{playerLabel(row.player)}
								</span>
								{row.sentOff && <Tag>{t("coach.live.sentOffTag")}</Tag>}
								{row.injured && <Tag>{t("coach.live.injuredTag")}</Tag>}
							</span>
							<span className="h-2.5 bg-surface-container">
								<i
									className="block h-full bg-navy-fill"
									style={{ width: `${(total / most) * 100}%` }}
								/>
							</span>
							{row.seconds.map((seconds, i) => (
								<span
									// biome-ignore lint/suspicious/noArrayIndexKey: the columns are fixed and in order
									key={i}
									className={`text-right tabular-nums ${
										none ? "font-semibold text-status-danger-text" : "text-text-light"
									}`}
								>
									{formatClock(seconds)}
								</span>
							))}
						</li>
					);
				})}
			</ul>
		</section>
	);
}

function Tag({ children }: { readonly children: string }) {
	return (
		<small className="shrink-0 rounded bg-status-danger-bg px-1 text-[11px] font-semibold text-status-danger-text">
			{children}
		</small>
	);
}
