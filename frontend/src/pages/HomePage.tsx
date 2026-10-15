import { NextStep } from "@/components/ui";
import { ActivityFinder } from "@/features/home/ActivityFinder";
import { ClubIntro } from "@/features/home/ClubIntro";
import { HomeHero } from "@/features/home/HomeHero";
import { NewsSection } from "@/features/home/NewsSection";
import { OtherActivities } from "@/features/home/OtherActivities";
import { SponsorsSection } from "@/features/home/SponsorsSection";
import { SportsShowcase } from "@/features/home/SportsShowcase";
import { pt, t } from "@/i18n";
import { whatsAppUrl } from "@/utils/contactLinks";

export function HomePage() {
	return (
		<div>
			{/* Hero */}
			<HomeHero />

			{/* Who the club is */}
			<ClubIntro />

			{/* Sports */}
			<SportsShowcase />

			{/* Beyond the season */}
			<OtherActivities />

			{/* News editorial */}
			<NewsSection />

			{/* Activity finder (mostly for the summer enrolments) */}
			<ActivityFinder />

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
