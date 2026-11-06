import { t } from "@/i18n";

const SPONSORS = [
	{ src: "/sponsors/bruma.webp", name: "Bruma", href: "https://www.bruma.pt/" },
	{ src: "/sponsors/ferfichapa.webp", name: "Ferfichapa", href: "https://www.perfichapa.com/" },
	{
		src: "/sponsors/formacao_saraiva.webp",
		name: "Formação Saraiva",
		href: "https://www.formacaosaraiva.pt/",
	},
	{
		src: "/sponsors/kanimambo.webp",
		name: "Kanimambo",
		href: "https://www.facebook.com/kanimambostirso/",
	},
	{ src: "/sponsors/medsky.webp", name: "Medsky", href: "https://www.medsky.pt/" },
	{
		src: "/sponsors/twins_socks.webp",
		name: "Twins Socks",
		href: "https://www.facebook.com/twinssocks/",
	},
	{ src: "/sponsors/groove.webp", name: "Groove", href: "https://groovespot.pt/" },
] as const;

/**
 * Partner logos in a slow, endless ticker that pauses on hover or keyboard focus. The track holds
 * the logos twice for a seamless loop; the copy is hidden from assistive technology and the tab
 * order. With reduced motion the ticker stands still and shows each logo once, wrapped.
 */
export function SponsorsSection() {
	return (
		<section aria-labelledby="sponsors-title" className="border-y border-outline bg-surface py-16">
			<div className="container">
				<h2 id="sponsors-title" className="text-label mb-10 text-center text-text-muted">
					{t("pages.home.sponsorsTitle")}
				</h2>
			</div>
			<div className="relative overflow-hidden">
				<div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-surface to-transparent motion-reduce:hidden" />
				<div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-surface to-transparent motion-reduce:hidden" />

				<div className="animate-scroll-left flex w-max items-center gap-16 px-8 motion-reduce:w-auto motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-x-12 motion-reduce:gap-y-6">
					<ul className="contents">
						{SPONSORS.map((sponsor) => (
							<li key={sponsor.name}>
								<SponsorLogo {...sponsor} />
							</li>
						))}
					</ul>
					<div className="contents motion-reduce:hidden" aria-hidden="true" inert>
						{SPONSORS.map((sponsor) => (
							<SponsorLogo key={sponsor.name} {...sponsor} />
						))}
					</div>
				</div>
			</div>
		</section>
	);
}

function SponsorLogo({ src, name, href }: Readonly<{ src: string; name: string; href: string }>) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			className="group flex h-16 w-40 shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
		>
			<img
				src={src}
				alt={name}
				loading="lazy"
				className="max-h-full max-w-full object-contain opacity-60 grayscale transition group-hover:opacity-100 group-hover:grayscale-0 group-focus-visible:opacity-100 group-focus-visible:grayscale-0"
			/>
		</a>
	);
}
