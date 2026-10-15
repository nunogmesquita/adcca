import { useState } from "react";
import { ButtonLink, ResponsiveImage } from "@/components/ui";
import { pt, t } from "@/i18n";

/** Full-colour photos of the club in kit; one is picked per visit. */
export const HERO_PHOTOS = [
	"/images/adcca/adcca2.jpeg",
	"/images/adcca/adcca3.jpeg",
	"/images/adcca/adcca7.jpeg",
	"/images/futsal/futsal3.jpeg",
	"/images/futsal/futsal6.jpeg",
	"/images/futsal/futsal13.jpeg",
] as const;

// Each line of the chant is bigger than the last, like a crowd building up.
const CHANT_SIZES = ["text-[0.58em]", "text-[0.78em]", "text-[1em]"] as const;

export function HomeHero() {
	const [photo] = useState(
		() => HERO_PHOTOS[Math.floor(Math.random() * HERO_PHOTOS.length)] ?? HERO_PHOTOS[0],
	);

	return (
		<section className="relative isolate flex min-h-[min(70svh,620px)] items-end overflow-hidden bg-navy">
			<ResponsiveImage
				src={photo}
				priority
				aria-hidden="true"
				className="absolute inset-0 -z-10 h-full w-full object-cover"
			/>
			<div className="absolute inset-0 -z-10 bg-gradient-to-t from-navy via-navy/70 to-navy/10 md:bg-gradient-to-r md:from-navy/95 md:via-navy/65 md:to-navy/20" />

			<div className="container w-full py-12 md:py-16">
				<div className="flex max-w-2xl flex-col items-start gap-5">
					<h1 className="font-display text-[clamp(3.25rem,1.75rem+5.5vw,6.5rem)] font-extrabold uppercase leading-none text-white">
						<span className="sr-only">{t("pages.home.heroTitle")}. </span>
						{pt.pages.home.heroChant.map((line, i) => (
							<span
								// biome-ignore lint/suspicious/noArrayIndexKey: the chant repeats "Mais,", so the line number is the identity
								key={i}
								className={`animate-chant block ${CHANT_SIZES[i] ?? ""}`}
								style={{ animationDelay: `${i * 140}ms` }}
							>
								{line}
							</span>
						))}
					</h1>

					<p className="text-body-lg max-w-xl text-white/85">{t("pages.home.heroDescription")}</p>

					<div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
						<ButtonLink to="/quem-somos" size="lg">
							{t("pages.home.heroPrimary")}
							<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
								arrow_forward
							</span>
						</ButtonLink>
						<ButtonLink to="/modalidades" variant="inverse" size="lg">
							{t("pages.home.heroSecondary")}
						</ButtonLink>
					</div>
				</div>
			</div>
		</section>
	);
}
