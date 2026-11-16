import type { AgendaGame } from "@/api/agenda";
import { lisbonParts } from "@/features/coach/calendar/calendarDates";
import { ClubCrest } from "@/features/games/components/ClubCrest";
import { t } from "@/i18n";
import { dayHeading, sidesOf, teamLabel } from "../agendaView";

/**
 * The next game as a pavilion scoreboard: the two crests and, between them, the kick-off time, the
 * live score while the live tool records it, or "vs" while it is under way without one.
 */
export function FeaturedGame({ game }: { readonly game: AgendaGame }) {
	const [home, away] = sidesOf(game);
	const when = lisbonParts(game.startsAt);
	const running = game.state === "LIVE";
	const centre = running
		? game.live
			? `${home.score}–${away.score}`
			: t("agenda.vs")
		: game.timeTbd
			? t("agenda.vs")
			: when.time;
	const meta = [game.competition, game.round ? `jornada ${game.round}` : null]
		.filter(Boolean)
		.join(", ");

	return (
		<article
			aria-label={t("agenda.featured")}
			className="flex flex-col gap-6 rounded-md bg-navy-panel px-5 py-6 text-white sm:px-7"
		>
			<div className="flex items-center justify-between gap-3 text-sm">
				{running ? (
					<span className="inline-flex items-center gap-2 font-bold text-white">
						<span
							aria-hidden="true"
							className="size-2.5 rounded-full bg-secondary motion-safe:animate-pulse"
						/>
						{game.live ? t("agenda.live") : t("agenda.running")}
					</span>
				) : (
					<span className="font-bold text-secondary">{t("agenda.featured")}</span>
				)}
				<span className="text-right text-white/75">{teamLabel(game)}</span>
			</div>
			{/* Crests on one line and the time centred on them, whatever length the names below. */}
			<div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3 text-center">
				{[home, away].map((side, i) => (
					<div
						key={side.ours ? "us" : "them"}
						className={`flex flex-col items-center gap-2 ${i === 1 ? "order-3" : ""}`}
					>
						<ClubCrest
							ours={side.ours}
							name={side.name}
							initials={side.initials}
							crestUrl={side.crestUrl}
							size="lg"
							onDark
						/>
						<span className="text-sm font-bold sm:text-base">{side.name}</span>
					</div>
				))}
				<div
					className={`order-2 flex h-16 min-w-24 items-center justify-center font-display font-extrabold leading-none tabular-nums ${
						game.timeTbd && !running ? "text-4xl" : "text-6xl sm:text-7xl"
					}`}
				>
					{centre}
				</div>
			</div>
			<div className="flex flex-col gap-1 border-t border-white/15 pt-4 text-base">
				<span className="font-semibold">
					{running
						? t("agenda.startedAt", { time: when.time })
						: `${dayHeading(when.date)}${game.timeTbd ? `, ${t("games.timeTbdShort").toLowerCase()}` : ""}`}
				</span>
				{meta && <span className="text-white/75">{meta}</span>}
				{game.venue && <span className="text-white/75">{game.venue}</span>}
				{game.mapsLink && (
					<a
						href={game.mapsLink}
						target="_blank"
						rel="noopener noreferrer"
						className="self-start py-1 font-semibold text-secondary hover:underline"
					>
						{t("games.mapsLink")}
					</a>
				)}
			</div>
		</article>
	);
}
