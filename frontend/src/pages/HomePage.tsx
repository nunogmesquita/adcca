import { LinkCard, NextStep } from "@/components/ui";
import { TrustStrip } from "@/features/club/TrustStrip";
import { ActivityFinder } from "@/features/home/ActivityFinder";
import { HomeHero } from "@/features/home/HomeHero";
import { NewsSection } from "@/features/home/NewsSection";
import { SponsorsSection } from "@/features/home/SponsorsSection";
import { pt, t } from "@/i18n";
import { whatsAppUrl } from "@/utils/contactLinks";

export function HomePage() {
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

			{/* Next step */}
			<NextStep
				title={t("pages.home.ctaTitle")}
				description={t("pages.home.ctaDescription")}
				actions={[
					{
						label: t("components.contactForm.whatsAppCta"),
						to: whatsAppUrl(pt.pages.contacts.phone1, pt.pages.contacts.whatsAppMessage),
					},
					{ label: t("navigation.contacts"), to: "/contactos" },
				]}
			/>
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
