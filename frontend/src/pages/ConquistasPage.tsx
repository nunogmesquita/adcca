import { useEffect } from "react";
import { useLocation } from "react-router";
import { BannerRail, NextStep } from "@/components/ui";
import { firstSeason, sportsWithResults, titlesOf } from "@/features/conquistas/conquistas";
import { SportChapter } from "@/features/conquistas/SportChapter";
import { titleBanner } from "@/features/conquistas/titleBanners";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";

export function ConquistasPage() {
	const { season } = useActiveSeason();
	const { hash } = useLocation();
	usePageMeta({
		title: t("pages.conquistas.title"),
		description: t("pages.conquistas.description", { since: firstSeason() ?? "" }),
	});

	// Arriving from another page, e.g. /modalidades/conquistas#futsal from a sport's card.
	useEffect(() => {
		if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
	}, [hash]);

	return (
		<div>
			<section className="bg-navy text-white">
				<BannerRail
					banners={titlesOf().map(titleBanner)}
					label={t("pages.conquistas.bannersLabel")}
					animated
				/>
				<div className="container flex flex-col gap-4 pb-12 pt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
					<h1 className="text-display">{t("pages.conquistas.title")}</h1>
					<p className="text-body-lg max-w-md text-start hyphens-manual text-white/85 lg:mb-2">
						{t("pages.conquistas.description", { since: firstSeason() ?? "" })}
					</p>
				</div>
			</section>

			{sportsWithResults().map((sport, index) => (
				<SportChapter key={sport} sport={sport} tone={index % 2 === 0 ? "surface" : "dim"} />
			))}

			<NextStep
				title={t("pages.modalidades.ctaTitle", { season: season ?? "" }).trim()}
				description={t("pages.modalidades.ctaDescription")}
				actions={[
					{ label: t("pages.modalidades.ctaEnroll"), to: "/inscricoes" },
					{ label: t("pages.modalidades.ctaSchedules"), to: "/horarios" },
				]}
			/>
		</div>
	);
}
