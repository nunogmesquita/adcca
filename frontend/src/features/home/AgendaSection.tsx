import { useState } from "react";
import { Link } from "react-router";
import type { AgendaGame } from "@/api/agenda";
import { Tabs } from "@/components/ui/Tabs";
import { byDay, dayHeading, weekRangeLong } from "@/features/agenda/agendaView";
import { AgendaGameRow } from "@/features/agenda/components/AgendaGameRow";
import { FeaturedGame } from "@/features/agenda/components/FeaturedGame";
import { useAgenda } from "@/features/agenda/useAgenda";
import { t } from "@/i18n";

type Tab = "upcoming" | "results";

function DayList({ games }: { readonly games: readonly AgendaGame[] }) {
	return (
		<div>
			{byDay(games).map(({ date, games: day }) => (
				<section key={date} aria-label={dayHeading(date)}>
					<h3 className="mt-5 text-sm font-bold text-text-light">{dayHeading(date)}</h3>
					<ul className="divide-y divide-border border-b border-border">
						{day.map((game) => (
							<li key={game.id}>
								<AgendaGameRow game={game} />
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	);
}

/**
 * The home page's agenda: the next game as a scoreboard, then this week's games and last weekend's
 * results. Like the news, it is extra: it hides when it fails or the season has no games.
 */
export function AgendaSection() {
	const agenda = useAgenda();
	const [tab, setTab] = useState<Tab>("upcoming");
	const data = agenda.data;
	if (!data || (!data.featured && data.upcoming.length === 0 && data.results.length === 0))
		return null;

	return (
		<section aria-labelledby="agenda-home-title" className="bg-surface py-12 md:py-16">
			<div className="container space-y-7">
				<div className="flex flex-wrap items-end justify-between gap-3">
					<div>
						{/* The same heading as the other home sections (see Section). */}
						<h2 id="agenda-home-title" className="text-headline-xl text-on-surface">
							{t("agenda.title")}
						</h2>
						<p className="text-body-lg mt-3 text-on-surface-variant">
							{weekRangeLong(data.weekStart, data.weekEnd)}
						</p>
					</div>
					<Link
						to="/agenda"
						className="py-3 text-base font-semibold text-navy-ink hover:text-primary"
					>
						{t("agenda.full")}
					</Link>
				</div>
				<div className="flex flex-wrap items-start gap-10">
					{data.featured && (
						<div className="w-full max-w-[30rem] flex-[1_1_22rem]">
							<FeaturedGame game={data.featured} />
						</div>
					)}
					<div className="min-w-0 flex-[999_1_30rem]">
						<Tabs<Tab>
							tabs={[
								{ id: "upcoming", label: t("agenda.upcoming"), count: data.upcoming.length },
								{ id: "results", label: t("agenda.results"), count: data.results.length },
							]}
							value={tab}
							onChange={setTab}
							label={t("agenda.title")}
							idPrefix="agenda-home"
						>
							{tab === "upcoming" && (
								<>
									{data.upcomingFrom && (
										<p className="mt-4 text-sm text-text-light">
											{t("agenda.nextDate", { date: dayHeading(data.upcomingFrom) })}
										</p>
									)}
									<DayList games={data.upcoming} />
								</>
							)}
							{tab === "results" &&
								(data.results.length > 0 ? (
									<DayList games={data.results} />
								) : (
									<p className="mt-5 text-base text-text-light">{t("agenda.noResults")}</p>
								))}
						</Tabs>
					</div>
				</div>
			</div>
		</section>
	);
}
