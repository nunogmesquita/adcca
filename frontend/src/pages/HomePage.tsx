import { ClubIntro } from "@/features/home/ClubIntro";
import { ConquistasBand } from "@/features/home/ConquistasBand";
import { HomeHero } from "@/features/home/HomeHero";
import { NewsSection } from "@/features/home/NewsSection";
import { OtherActivities } from "@/features/home/OtherActivities";
import { SponsorsSection } from "@/features/home/SponsorsSection";
import { SportsShowcase } from "@/features/home/SportsShowcase";

export function HomePage() {
	return (
		<div>
			{/* Hero */}
			<HomeHero />

			{/* Who the club is */}
			<ClubIntro />

			{/* Sports */}
			<SportsShowcase />

			{/* Titles won */}
			<ConquistasBand />

			{/* Beyond the season */}
			<OtherActivities />

			{/* News editorial */}
			<NewsSection />

			{/* Sponsors */}
			<SponsorsSection />
		</div>
	);
}
