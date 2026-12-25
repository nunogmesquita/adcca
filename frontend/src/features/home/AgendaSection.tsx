import { Link } from "react-router";
import { type HomeListKind, homeList } from "@/features/agenda/agendaView";
import { FeaturedGame } from "@/features/agenda/components/FeaturedGame";
import { HomeGameRow } from "@/features/agenda/components/HomeGameRow";
import { useAgenda } from "@/features/agenda/useAgenda";
import { lisbonParts } from "@/features/coach/calendar/calendarDates";
import { t } from "@/i18n";

const TITLES: Record<HomeListKind, string> = {
	week: t("agenda.thisWeek"),
	results: t("agenda.results"),
	upcoming: t("agenda.upcoming"),
};

/**
 * The home page's agenda: the next game as a scoreboard beside one list, titled by what it holds
 * (see homeList). Like the news, it is extra: it hides when it fails or the season has no games.
 */
export function AgendaSection() {
	const { data } = useAgenda();
	if (!data) return null;
	const { kind, games } = homeList(data, lisbonParts(new Date().toISOString()).date);
	if (!data.featured && games.length === 0) return null;

	return (
		<section aria-labelledby="agenda-home-title" className="bg-surface py-12 md:py-16">
			<div className="container space-y-7">
				<div className="flex flex-wrap items-end justify-between gap-x-3">
					{/* The same heading as the other home sections (see Section). */}
					<h2 id="agenda-home-title" className="text-headline-xl text-on-surface">
						{TITLES[kind]}
					</h2>
					<Link
						to="/agenda"
						className="py-3 text-base font-semibold text-navy-ink hover:text-primary"
					>
						{t("agenda.full")}
					</Link>
				</div>
				<div className="flex flex-wrap items-start gap-x-10 gap-y-7">
					{data.featured && (
						<div className="w-full max-w-[30rem] flex-[1_1_22rem]">
							<FeaturedGame game={data.featured} />
						</div>
					)}
					{games.length > 0 && (
						<ul className="min-w-0 flex-[999_1_30rem] divide-y divide-border border-b border-t-2 border-b-border border-t-on-surface">
							{games.map((game) => (
								<li key={game.id}>
									<HomeGameRow game={game} />
								</li>
							))}
						</ul>
					)}
				</div>
			</div>
		</section>
	);
}
