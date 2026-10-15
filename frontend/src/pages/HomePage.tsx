import { Link } from "react-router";
import { CTABlock } from "@/components/ui";
import { TrustStrip } from "@/features/club/TrustStrip";
import { ActivityFinder } from "@/features/home/ActivityFinder";
import { HomeHero } from "@/features/home/HomeHero";
import { NewsSection } from "@/features/home/NewsSection";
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
		<section className="bg-surface py-20" id="inscricoes">
			<div className="container">
				{/* Section header */}
				<div className="mb-12 flex flex-col gap-2 border-b border-outline pb-6 md:flex-row md:items-end md:justify-between">
					<div className="flex flex-col gap-1">
						<span className="text-label text-primary">{t("pages.home.quickLinksLabel")}</span>
					</div>
				</div>

				<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
					{/* Card 1 - Equipment (highlighted) */}
					<QuickLinkCard
						to="/inscricoes/equipamentos"
						label={t("pages.home.quickLinkShopLabel")}
						title={t("pages.home.quickLinkShopTitle")}
						action={t("pages.home.quickLinkShopAction")}
						icon="apparel"
						highlighted
					/>

					{/* Card 2 - Férias */}
					<QuickLinkCard
						to="/ferias-desportivas"
						label={t("pages.home.quickLinkFeriasDesportivasLabel")}
						title={t("pages.home.quickLinkFeriasDesportivasTitle")}
						action={t("pages.home.quickLinkFeriasDesportivasAction")}
						icon="celebration"
					/>
				</div>
			</div>
		</section>
	);
}

function QuickLinkCard({
	to,
	label,
	title,
	action,
	icon,
	highlighted = false,
}: Readonly<{
	to: string;
	label: string;
	title: string;
	action: string;
	icon: string;
	highlighted?: boolean;
}>) {
	const base = highlighted
		? "bg-secondary text-navy"
		: "border border-outline bg-surface text-on-surface";
	const iconColor = highlighted ? "text-navy/15" : "text-primary/10";
	const hoverTitle = highlighted ? "" : "group-hover:text-primary";
	const actionColor = highlighted ? "text-navy" : "text-on-surface group-hover:text-primary";

	return (
		<Link
			to={to}
			target={to.startsWith("http") ? "_blank" : undefined}
			rel={to.startsWith("http") ? "noopener noreferrer" : undefined}
			className={`group relative flex aspect-square flex-col overflow-hidden p-8 transition hover:shadow-lg ${base}`}
		>
			{/* BG icon */}
			<div className="absolute right-0 top-0 p-6 transition-all duration-500 group-hover:scale-110 group-hover:opacity-40">
				<span className={`material-symbols-outlined text-[120px] ${iconColor}`}>{icon}</span>
			</div>

			<div className="flex-1">
				<span className="text-label mb-4 block opacity-70">{label}</span>
				<h3 className={`text-headline-lg leading-tight transition ${hoverTitle}`}>
					{title
						.split(" ")
						.slice(0, 2)
						.join("\n")
						.split("\n")
						.map((line, i) => (
							<span key={line}>
								{i > 0 && <br />}
								{line}{" "}
							</span>
						))}
					{title.split(" ").slice(2).join(" ")}
				</h3>
			</div>

			<div className={`mt-auto flex items-center gap-2 transition ${actionColor}`}>
				<span className="text-label">{action}</span>
				<span className="material-symbols-outlined">arrow_forward</span>
			</div>
		</Link>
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

/* ============ SPONSORS ============ */

const SPONSORS = [
	{ src: "/sponsors/bruma.png", alt: "Bruma", href: "https://www.bruma.pt/" },
	{ src: "/sponsors/ferfichapa.png", alt: "Ferfichapa", href: "https://www.perfichapa.com/" },
	{
		src: "/sponsors/formacao_saraiva.png",
		alt: "Formação Saraiva",
		href: "https://www.formacaosaraiva.pt/",
	},
	{
		src: "/sponsors/kanimambo.png",
		alt: "Kanimambo",
		href: "https://www.facebook.com/kanimambostirso/",
	},
	{ src: "/sponsors/medsky.png", alt: "Medsky", href: "https://www.medsky.pt/" },
	{
		src: "/sponsors/twins_socks.png",
		alt: "Twins Socks",
		href: "https://www.facebook.com/twinssocks/",
	},
	{ src: "/sponsors/groove.jpeg", alt: "Groove", href: "https://groovespot.pt/" },
];

function SponsorsSection() {
	return (
		<section className="border-y border-outline bg-surface py-16">
			<div className="container">
				<h2 className="text-label mb-10 text-center text-text-muted">
					{t("pages.home.sponsorsTitle")}
				</h2>
			</div>
			{/* Full-width overflow hidden carousel */}
			<div className="relative overflow-hidden">
				{/* Fade edges */}
				<div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-surface to-transparent" />
				<div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-surface to-transparent" />

				{/* Scrolling track: duplicated items for seamless loop */}
				<div className="animate-scroll-left flex w-max items-center gap-16 px-8">
					{SPONSORS.map((sponsor) => (
						<a
							key={`first-${sponsor.alt}`}
							href={sponsor.href}
							target="_blank"
							rel="noopener noreferrer"
							className="flex h-16 w-40 shrink-0 items-center justify-center"
						>
							<img
								src={sponsor.src}
								alt={sponsor.alt}
								loading="lazy"
								className="max-h-full max-w-full object-contain opacity-60 grayscale transition hover:opacity-100 hover:grayscale-0"
							/>
						</a>
					))}
					{SPONSORS.map((sponsor) => (
						<a
							key={`second-${sponsor.alt}`}
							href={sponsor.href}
							target="_blank"
							rel="noopener noreferrer"
							tabIndex={-1}
							className="flex h-16 w-40 shrink-0 items-center justify-center"
						>
							<img
								src={sponsor.src}
								alt={sponsor.alt}
								loading="lazy"
								className="max-h-full max-w-full object-contain opacity-60 grayscale transition hover:opacity-100 hover:grayscale-0"
							/>
						</a>
					))}
				</div>
			</div>
		</section>
	);
}
