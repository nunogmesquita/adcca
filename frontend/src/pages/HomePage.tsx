import { Link } from "react-router";
import { CTABlock, HeroCarousel, SectionDivider } from "@/components/ui";
import { t } from "@/i18n";

const heroImages = [
	{ src: "/images/adcca/adcca1.jpeg", alt: "ADCCA - atividades desportivas" },
	{ src: "/images/futsal/futsal1.jpeg", alt: "Futsal ADCCA" },
	{ src: "/images/adcca/adcca3.jpeg", alt: "ADCCA - comunidade desportiva" },
	{ src: "/images/futsal/futsal5.jpeg", alt: "Futsal em ação" },
];

const activities = [
	{
		to: "/futsal",
		icon: "/images/futsal.svg",
		title: "navigation.futsal",
		desc: "pages.home.futsalDesc",
	},
	{
		to: "/voleibol",
		icon: "/images/voleibol.svg",
		title: "navigation.volleyball",
		desc: "pages.home.volleyballDesc",
	},
	{
		to: "/xadrez",
		icon: "/images/xadrez.svg",
		title: "navigation.chess",
		desc: "pages.home.chessDesc",
	},
	{
		to: "/danca",
		icon: "/images/danca.svg",
		title: "navigation.dance",
		desc: "pages.home.danceDesc",
	},
	{
		to: "/hoopi",
		icon: "/images/hoopi.svg",
		title: "navigation.hoopi",
		desc: "pages.home.hoopiDesc",
	},
	{
		to: "/ferias-desportivas",
		icon: "/images/ferias.svg",
		title: "navigation.feriasDesportivas",
		desc: "pages.home.holidaysDesc",
	},
] as const;

export function HomePage() {
	return (
		<div>
			{/* Hero Carousel */}
			<HeroCarousel images={heroImages} overlay="dark">
				<h1 className="font-display text-7xl font-semibold text-white md:text-8xl">
					{t("pages.home.heroTitle")}
				</h1>
				<p className="mt-2 font-heading text-lg text-white/90">{t("pages.home.heroSubtitle")}</p>
				<p className="mx-auto mt-4 max-w-md text-base text-white/75">
					{t("pages.home.heroDescription")}
				</p>
				<div className="mt-8 flex flex-wrap justify-center gap-3">
					<Link
						to="/inscricoes"
						className="rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark hover:shadow-lg"
					>
						{t("pages.home.enrollBtn")}
					</Link>
					<Link
						to="/horarios"
						className="rounded-lg border-2 border-white/40 bg-white/15 px-7 py-3 text-sm font-semibold text-white transition hover:bg-white/25"
					>
						{t("pages.home.schedulesBtn")}
					</Link>
				</div>
			</HeroCarousel>

			{/* Stats */}
			<section className="bg-navy py-12">
				<div className="container">
					<div className="grid grid-cols-1 gap-6 text-center md:grid-cols-3">
						<StatItem value="300+" label={t("pages.home.statAthletes")} />
						<StatItem value="6" label={t("pages.home.statSports")} />
						<StatItem value="15" label={t("pages.home.statYears")} />
					</div>
				</div>
			</section>

			<SectionDivider topColor="navy" bottomColor="white" direction="left" />

			{/* Activities */}
			<section className="py-16">
				<div className="container">
					<h2 className="mb-10 text-center font-sport text-3xl font-bold uppercase tracking-tight text-navy md:text-4xl">
						{t("pages.home.sportsTitle")}
					</h2>
					<div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
						{activities.map((a) => (
							<ActivityCard
								key={a.to}
								to={a.to}
								icon={a.icon}
								title={t(a.title)}
								description={t(a.desc)}
							/>
						))}
					</div>
				</div>
			</section>

			<SectionDivider topColor="white" bottomColor="light" direction="right" />

			{/* CTA */}
			<section className="bg-bg-light py-16">
				<div className="container">
					<CTABlock
						title={t("pages.home.ctaTitle")}
						description={t("pages.home.ctaDescription")}
						primaryAction={{ label: t("pages.home.ctaSchedules"), to: "/horarios" }}
						secondaryAction={{ label: t("pages.home.ctaEnroll"), to: "/inscricoes" }}
						variant="navy"
					/>
				</div>
			</section>

			{/* Sponsors */}
			<section className="border-t border-border py-12">
				<div className="container">
					<h2 className="mb-8 text-center font-heading text-sm font-semibold uppercase tracking-widest text-text-light">
						{t("pages.home.sponsorsTitle")}
					</h2>
					<div className="flex flex-wrap items-center justify-center gap-10">
						<SponsorLogo src="/sponsors/bruma.png" alt="Bruma" href="https://www.bruma.pt/" />
						<SponsorLogo
							src="/sponsors/ferfichapa.png"
							alt="Ferfichapa"
							href="https://www.perfichapa.com/"
						/>
						<SponsorLogo
							src="/sponsors/formacao_saraiva.png"
							alt="Formação Saraiva"
							href="https://www.formacaosaraiva.pt/"
						/>
						<SponsorLogo
							src="/sponsors/kanimambo.png"
							alt="Kanimambo"
							href="https://www.facebook.com/kanimambostirso/"
						/>
						<SponsorLogo src="/sponsors/medsky.png" alt="Medsky" href="https://www.medsky.pt/" />
						<SponsorLogo
							src="/sponsors/twins_socks.png"
							alt="Twins Socks"
							href="https://www.facebook.com/twinssocks/"
						/>
					</div>
				</div>
			</section>
		</div>
	);
}

function StatItem({ value, label }: Readonly<{ value: string; label: string }>) {
	return (
		<div>
			<span className="font-sport text-4xl font-extrabold text-secondary md:text-5xl">{value}</span>
			<span className="mt-1 block font-heading text-sm text-white/80">{label}</span>
		</div>
	);
}

function ActivityCard({
	to,
	icon,
	title,
	description,
}: Readonly<{
	to: string;
	icon: string;
	title: string;
	description: string;
}>) {
	return (
		<Link
			to={to}
			className="group relative overflow-hidden rounded-xl border border-border bg-white p-7 text-center transition hover:-translate-y-1 hover:border-secondary hover:shadow-lg"
		>
			<div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-primary to-secondary opacity-0 transition-opacity group-hover:opacity-100" />
			<img src={icon} alt="" aria-hidden="true" className="mx-auto mb-4 h-14 w-14 object-contain" />
			<h3 className="font-sport text-base font-bold uppercase tracking-tight text-navy">{title}</h3>
			<p className="mt-2 text-xs leading-relaxed text-text-light">{description}</p>
		</Link>
	);
}

function SponsorLogo({ src, alt, href }: Readonly<{ src: string; alt: string; href: string }>) {
	return (
		<a href={href} target="_blank" rel="noopener noreferrer">
			<img
				src={src}
				alt={alt}
				loading="lazy"
				className="h-12 w-auto object-contain opacity-60 grayscale transition hover:opacity-100 hover:grayscale-0"
			/>
		</a>
	);
}
