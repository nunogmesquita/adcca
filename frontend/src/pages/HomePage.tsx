import { CTABlock, LinkCard } from "@/components/ui";
import { TrustStrip } from "@/features/club/TrustStrip";
import { ActivityFinder } from "@/features/home/ActivityFinder";
import { HomeHero } from "@/features/home/HomeHero";
import { NewsSection } from "@/features/home/NewsSection";
import { SponsorsSection } from "@/features/home/SponsorsSection";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";

export function HomePage() {
	const { season } = useActiveSeason();
	const s = season ?? "";
	return (
		<div>
			{/* Hero */}
			<HomeHero />

			{/* Activity finder */}
			<ActivityFinder />

			{/* Quick Links */}
			<QuickLinksSection />

			{/* News editorial */}
			<NewsSection />

			{/* Club in figures */}
			<ClubFiguresSection />

			{/* Sponsors */}
			<SponsorsSection />

			{/* CTA */}
			<section className="bg-surface-dim py-20">
				<div className="container">
					<CTABlock
						title={t("pages.home.ctaTitle", { season: s })}
						description={t("pages.home.ctaDescription")}
						primaryAction={{ label: t("pages.home.ctaSchedules"), to: "/horarios" }}
						secondaryAction={{ label: t("pages.home.ctaEnroll"), to: "/inscricoes" }}
						variant="navy"
					/>
				</div>
			</section>
		</div>
	);
}

/* ============ QUICK LINKS ============ */

function QuickLinksSection() {
	return (
		<section aria-labelledby="quick-links" className="bg-surface-dim py-16 md:py-20">
			<div className="container">
				<h2 id="quick-links" className="text-headline-lg mb-8 text-on-surface">
					{t("pages.home.quickLinksLabel")}
				</h2>
				<ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
					<li>
						<LinkCard
							to="/inscricoes/renovacao"
							icon="autorenew"
							eyebrow={t("pages.home.quickLinkRenewLabel")}
							title={t("pages.home.quickLinkRenewTitle")}
							description={t("pages.home.quickLinkRenewDesc")}
							action={t("pages.home.quickLinkRenewAction")}
						/>
					</li>
					<li>
						<LinkCard
							to="/inscricoes/equipamentos"
							icon="apparel"
							eyebrow={t("pages.home.quickLinkShopLabel")}
							title={t("pages.home.quickLinkShopTitle")}
							description={t("pages.home.quickLinkShopDesc")}
							action={t("pages.home.quickLinkShopAction")}
							tone="accent"
						/>
					</li>
					<li>
						<LinkCard
							to="/ferias-desportivas"
							icon="sunny"
							eyebrow={t("pages.home.quickLinkFeriasDesportivasLabel")}
							title={t("pages.home.quickLinkFeriasDesportivasTitle")}
							description={t("pages.home.quickLinkFeriasDesportivasDesc")}
							action={t("pages.home.quickLinkFeriasDesportivasAction")}
						/>
					</li>
				</ul>
			</div>
		</section>
	);
}

/* ============ CLUB IN FIGURES ============ */

function ClubFiguresSection() {
	return (
		<section
			aria-labelledby="club-figures"
			className="border-y border-outline bg-surface-dim py-14"
		>
			<div className="container">
				<h2 id="club-figures" className="sr-only">
					{t("club.facts.title")}
				</h2>
				<TrustStrip />
			</div>
		</section>
	);
}
