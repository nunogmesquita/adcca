import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { PageHero, Tabs } from "@/components/ui";
import {
	CONQUISTAS,
	CONQUISTAS_PATH,
	type Conquista,
	type ConquistaSport,
	sportsWithResults,
} from "@/features/conquistas/conquistas";
import { PalmaresRow } from "@/features/conquistas/PalmaresRow";
import { TrophyCount } from "@/features/conquistas/TrophyCount";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";

const rowsOf = (sport: ConquistaSport): Conquista[] =>
	CONQUISTAS.filter((c) => c.sport === sport).sort((a, b) =>
		(b.season ?? "").localeCompare(a.season ?? ""),
	);

/** Palmarés: one tab per sport; its titles as large rows, then the rest in a box beneath. */
export function PalmaresPage() {
	usePageMeta({
		title: t("pages.conquistas.title"),
		description: t("pages.conquistas.description"),
	});
	const sports = sportsWithResults();
	const { hash } = useLocation();
	// Arriving from a sport's card, e.g. /modalidades/palmares#volleyball.
	const fromHash = sports.find((sport) => sport === hash.slice(1));
	const [sport, setSport] = useState<ConquistaSport | undefined>(fromHash ?? sports[0]);
	if (!sport) return null;

	const rows = rowsOf(sport);
	const titles = rows.filter((c) => c.tier === "title");
	const others = rows.filter((c) => c.tier !== "title");
	const finalsAndPodiums = others.filter((c) => c.tier === "final" || c.tier === "podium").length;
	const sportName = pt.pages.modalidades[sport].title;

	return (
		<div>
			<PageHero
				image="/images/futsal/futsal2.jpeg"
				title={t("pages.conquistas.title")}
				subtitle={t("pages.conquistas.description")}
				height="short"
				aside={
					titles.length > 0 && (
						<TrophyCount titles={titles.length} sport={sportName} others={finalsAndPodiums} />
					)
				}
			>
				<Link
					to="/modalidades"
					className="inline-flex min-h-11 items-center gap-1 text-base font-semibold text-white/90 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
				>
					‹ {t("pages.conquistas.back")}
				</Link>
			</PageHero>
			<div className="container pb-16 pt-6">
				<Tabs
					tabs={sports.map((key) => ({
						id: key,
						label: pt.pages.modalidades[key].title,
						count: rowsOf(key).length,
					}))}
					value={sport}
					onChange={setSport}
					label={t("pages.conquistas.sports")}
					idPrefix="palmares"
				>
					{titles.length > 0 && (
						<ul aria-label={t("pages.conquistas.titles")}>
							{titles.map((result) => (
								<li key={`${result.name}-${result.season ?? ""}`}>
									<PalmaresRow result={result} />
								</li>
							))}
						</ul>
					)}
					{others.length > 0 && (
						<section
							aria-labelledby="palmares-others"
							className="mt-12 rounded-xl bg-surface-dim px-5 py-6 sm:px-8"
						>
							<h2
								id="palmares-others"
								className="font-display text-2xl font-extrabold uppercase text-navy-ink"
							>
								{others.some((c) => c.tier === "participation")
									? t("pages.conquistas.othersHeadingMixed")
									: t("pages.conquistas.othersHeading")}
							</h2>
							<ul className="mt-2 grid grid-cols-1 gap-x-10 md:grid-cols-2">
								{others.map((result) => (
									<li key={`${result.name}-${result.season ?? ""}`}>
										<PalmaresRow result={result} size="compact" />
									</li>
								))}
							</ul>
						</section>
					)}
				</Tabs>
			</div>
		</div>
	);
}

/** The old /modalidades/conquistas addresses, sent to the new page with any #sport kept. */
export function PalmaresRedirect() {
	const { hash } = useLocation();
	return <Navigate to={{ pathname: CONQUISTAS_PATH, hash }} replace />;
}
