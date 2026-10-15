import { useState } from "react";
import { ButtonLink, Crest, ResponsiveImage } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";

/** Full-colour photos of the club in kit; one is picked per visit. */
export const HERO_PHOTOS = [
	"/images/adcca/adcca2.jpeg",
	"/images/adcca/adcca3.jpeg",
	"/images/adcca/adcca7.jpeg",
	"/images/futsal/futsal3.jpeg",
	"/images/futsal/futsal6.jpeg",
	"/images/futsal/futsal13.jpeg",
] as const;

/** Opening band: the club's name as a wordmark over a photo of its kids, with the way in. */
export function HomeHero() {
	const [photo] = useState(
		() => HERO_PHOTOS[Math.floor(Math.random() * HERO_PHOTOS.length)] ?? HERO_PHOTOS[0],
	);
	const { season } = useActiveSeason();

	return (
		<section className="relative isolate flex min-h-[min(68svh,600px)] items-end overflow-hidden bg-navy">
			<ResponsiveImage
				src={photo}
				priority
				aria-hidden="true"
				className="absolute inset-0 -z-10 h-full w-full object-cover"
			/>
			<div className="absolute inset-0 -z-10 bg-gradient-to-t from-navy via-navy/75 to-navy/20 md:bg-gradient-to-r md:from-navy/95 md:via-navy/70 md:to-navy/15" />

			<div className="container w-full py-10 md:py-14">
				<div className="flex max-w-2xl flex-col items-start">
					<Crest className="animate-chant h-16 w-auto md:h-20" size={80} />

					<h1 className="mt-4 flex flex-col">
						<span
							className="animate-chant font-display text-[clamp(4.5rem,2.5rem+8vw,9.5rem)] font-extrabold uppercase leading-[0.85] tracking-tight text-white"
							style={{ animationDelay: "80ms" }}
						>
							{t("pages.home.heroName")}
						</span>
						<span
							className="animate-chant text-body-lg mt-3 font-semibold text-white"
							style={{ animationDelay: "160ms" }}
						>
							{t("pages.home.heroFullName")}
						</span>
					</h1>

					<p
						className="animate-chant mt-4 font-display text-[clamp(1.75rem,1.4rem+1.4vw,2.5rem)] font-extrabold uppercase leading-none text-secondary"
						style={{ animationDelay: "240ms" }}
					>
						{t("pages.home.heroTagline")}
					</p>

					<p className="text-body-md mt-4 max-w-xl text-white/85">
						{t("pages.home.heroDescription")}
					</p>

					<div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
						<ButtonLink to="/quem-somos" size="lg">
							{t("pages.home.heroPrimary")}
						</ButtonLink>
						<ButtonLink to="/inscricoes" variant="inverse" size="lg">
							{t("navigation.enrollCta", { season: season ?? "" }).trim()}
							<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
								arrow_forward
							</span>
						</ButtonLink>
					</div>
				</div>
			</div>
		</section>
	);
}
