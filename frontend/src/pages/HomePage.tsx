import { AgendaSection } from "@/features/home/AgendaSection";
import { ClubIntro } from "@/features/home/ClubIntro";
import { FeriasPosterSection } from "@/features/home/FeriasPosterSection";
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

			{/* The open Férias Desportivas edition's poster, when it has one */}
			<FeriasPosterSection />

			{/* This week's games and last weekend's results */}
			<AgendaSection />

			{/* Who the club is */}
			<ClubIntro />

			{/* Sports */}
			<SportsShowcase />

			{/* Beyond the season */}
			<OtherActivities />

			{/* News editorial */}
			<NewsSection />

			{/* Sponsors */}
			<SponsorsSection />
		</div>
	);
}
