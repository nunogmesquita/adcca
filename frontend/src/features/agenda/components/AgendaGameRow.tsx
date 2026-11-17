import type { AgendaGame } from "@/api/agenda";
import { ClubCrest } from "@/features/games/components/ClubCrest";
import { t } from "@/i18n";
import { leftColumn, overtimeLine, setsLine, sidesOf, type Tone, teamLabel } from "../agendaView";

const TONES: Record<Tone, string> = {
	neutral: "text-navy-ink",
	win: "text-status-success-text",
	draw: "text-text-light",
	loss: "text-status-danger-text",
	live: "text-primary",
	warning: "text-status-warning-text",
	muted: "text-text-light",
};

interface AgendaGameRowProps {
	readonly game: AgendaGame;
	/** On a page already filtered by sport, the label drops it. */
	readonly withSport?: boolean;
	/** Show the venue and its map link (the full agenda); the home list keeps it short. */
	readonly withMap?: boolean;
}

/**
 * One game: the time (or "Final" and the outcome, or the live state), the team, the two clubs stacked
 * home first with their own score, and where it is played.
 */
export function AgendaGameRow({ game, withSport = true, withMap = false }: AgendaGameRowProps) {
	const left = leftColumn(game);
	const sets = setsLine(game);
	const overtime = overtimeLine(game);
	const long = left.main.length > 6;
	return (
		// The team label sits on its own row above, so the time, the clubs and the venue centre on the
		// clubs alone.
		<div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 py-3.5 md:grid-cols-[4.75rem_minmax(0,1fr)_minmax(0,13rem)]">
			<span className="col-start-2 row-start-1 text-sm font-semibold text-text-light md:col-span-2">
				{teamLabel(game, withSport)}
			</span>
			<div className="col-start-1 row-start-2 flex flex-col gap-0.5">
				<span
					className={`font-display font-extrabold leading-none tabular-nums ${long ? "text-sm" : "text-2xl"} ${
						left.struck
							? "text-text-light line-through"
							: left.tone === "live"
								? TONES.live
								: "text-navy-ink"
					}`}
				>
					{left.main}
				</span>
				{left.small && (
					<span className={`text-xs font-bold ${TONES[left.tone]}`}>{left.small}</span>
				)}
			</div>
			<div className="col-start-2 row-start-2 flex min-w-0 flex-col gap-1.5">
				{sidesOf(game).map((side) => (
					<span
						key={side.ours ? "us" : "them"}
						className={`flex items-center gap-2.5 text-base ${side.ours ? "font-bold text-on-surface" : "text-on-surface"}`}
					>
						<ClubCrest
							ours={side.ours}
							name={side.name}
							initials={side.initials}
							crestUrl={side.crestUrl}
						/>
						<span className="min-w-0 truncate">{side.name}</span>
						{side.score != null && (
							<span className="ml-auto font-display text-xl font-extrabold tabular-nums">
								{side.score}
							</span>
						)}
					</span>
				))}
				{sets && (
					<span className="text-sm tabular-nums text-text-light [word-spacing:0.4em]">
						{t("agenda.sets", { sets })}
					</span>
				)}
				{overtime && <span className="text-sm tabular-nums text-text-light">{overtime}</span>}
			</div>
			<div className="col-start-2 row-start-3 flex flex-col gap-1 text-sm text-text-light md:col-start-3 md:row-start-2 md:text-right">
				{game.venue && <span>{game.venue}</span>}
				{withMap && game.mapsLink && game.status === "SCHEDULED" && (
					<a
						href={game.mapsLink}
						target="_blank"
						rel="noopener noreferrer"
						className="self-start py-1 font-semibold text-navy-ink underline-offset-2 hover:text-primary hover:underline md:self-end"
					>
						{t("games.mapsLink")}
					</a>
				)}
			</div>
		</div>
	);
}
