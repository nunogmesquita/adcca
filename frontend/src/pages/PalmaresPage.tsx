import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { Tabs } from "@/components/ui";
import {
	CONQUISTAS,
	CONQUISTAS_PATH,
	type Conquista,
	type ConquistaSport,
	sportsWithResults,
} from "@/features/conquistas/conquistas";
import { PalmaresRow } from "@/features/conquistas/PalmaresRow";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";

const rowsOf = (sport: ConquistaSport): Conquista[] =>
	CONQUISTAS.filter((c) => c.sport === sport).sort((a, b) =>
		(b.season ?? "").localeCompare(a.season ?? ""),
	);

/** Palmarés: one tab per sport, one row per result, each opening to the team that won it. */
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

	return (
		<div>
			<header className="bg-surface-dim">
				<div className="container pb-0 pt-6">
					<Link
						to="/modalidades"
						className="inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					>
						‹ {t("pages.conquistas.back")}
					</Link>
					<h1 className="text-display mb-4 text-navy">{t("pages.conquistas.title")}</h1>
				</div>
			</header>
			<div className="container pb-16 pt-2">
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
					<ul>
						{rowsOf(sport).map((result) => (
							<li key={`${result.name}-${result.season ?? ""}`}>
								<PalmaresRow result={result} />
							</li>
						))}
					</ul>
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
