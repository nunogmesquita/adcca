import type { AgendaGame } from "@/api/agenda";
import { lisbonParts } from "@/features/coach/calendar/calendarDates";
import { t } from "@/i18n";
import { leftColumn, overtimeLine, scoreLine, setsLine, shortDay, teamLabel } from "../agendaView";
import { TONES } from "./AgendaGameRow";

/**
 * One game of the home page's list: its day, the team and who it plays, and the time, or the score
 * once there is one. Crests, venue and map stay on the full agenda.
 */
export function HomeGameRow({ game }: { readonly game: AgendaGame }) {
	const { date } = lisbonParts(game.startsAt);
	const { weekday, day } = shortDay(date);
	const status = leftColumn(game);
	const score = game.status === "SCHEDULED" ? scoreLine(game) : null;
	const main = score ?? status.main;
	// With the score in its place, a running game still says that it is running.
	const small =
		score && status.tone === "live"
			? [status.main, status.small].filter(Boolean).join(", ")
			: status.small;
	const sets = setsLine(game);
	// U+2060 around the dash keeps a set such as "25–21" on one line.
	const details = [
		sets && t("agenda.sets", { sets: sets.replaceAll("–", "\u2060–\u2060") }),
		overtimeLine(game),
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<div className="grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-x-3 py-4 md:grid-cols-[5.5rem_minmax(0,1fr)_auto] md:gap-x-5">
			<time
				dateTime={date}
				className="font-display text-[1.375rem] font-extrabold uppercase leading-none text-primary md:text-[1.625rem]"
			>
				<span className="block">{weekday}</span>
				<span className="block">{day}</span>
			</time>
			<div className="min-w-0">
				<p className="text-base font-bold text-on-surface md:text-lg">{teamLabel(game)}</p>
				<p className="mt-0.5 text-base text-on-surface-variant">
					{t(game.homeAway === "HOME" ? "agenda.atHome" : "agenda.away", {
						opponent: game.opponent.name,
					})}
				</p>
				{details && <p className="mt-0.5 text-sm tabular-nums text-text-light">{details}</p>}
			</div>
			<div className="text-right">
				<span
					className={`block font-display font-extrabold leading-none tabular-nums ${
						main.length > 6 ? "text-xl" : "text-3xl md:text-4xl"
					} ${
						status.struck
							? "text-text-light line-through"
							: status.tone === "live"
								? TONES.live
								: "text-navy-ink"
					}`}
				>
					{main}
				</span>
				{small && (
					<span className={`mt-1 block text-sm font-bold ${TONES[status.tone]}`}>{small}</span>
				)}
			</div>
		</div>
	);
}
