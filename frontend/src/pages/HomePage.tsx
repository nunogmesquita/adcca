import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { CTABlock } from "@/components/ui";
import { t } from "@/i18n";

export function HomePage() {
	return (
		<div className="-mt-20">
			{/* Hero */}
			<HeroSection />

			{/* Quick Links */}
			<QuickLinksSection />

			{/* Stats */}
			<StatsSection />

			{/* Activities / News Editorial */}
			<ActivitiesSection />

			{/* Sponsors */}
			<SponsorsSection />

			{/* CTA */}
			<section className="bg-surface-dim py-20">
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
		</div>
	);
}

/* ============ HERO ============ */

function HeroSection() {
	return (
		<section className="relative flex min-h-[85vh] w-full items-center overflow-hidden pt-20">
			{/* BG Image */}
			<div className="absolute inset-0 z-0">
				<img
					src="/images/adcca/adcca2.jpeg"
					alt=""
					aria-hidden="true"
					className="h-full w-full object-cover opacity-50 mix-blend-luminosity"
				/>
				<div className="absolute inset-0 bg-gradient-to-t from-surface-dim via-surface-dim/40 to-transparent" />
				<div className="absolute inset-0 bg-gradient-to-r from-surface-dim via-surface-dim/20 to-transparent" />
			</div>

			<div className="container relative z-10 flex flex-col gap-8 py-20 md:flex-row md:items-end md:justify-between">
				{/* Main content */}
				<div className="flex flex-1 flex-col items-start gap-6">
					{/* Badge */}
					<div className="inline-flex items-center gap-2 bg-primary px-4 py-2">
						<div className="h-2 w-2 animate-pulse rounded-full bg-secondary" />
						<span className="text-label-caps text-white">{t("pages.home.heroBadge")}</span>
					</div>

					<h1 className="text-display-mobile lg:text-display-lg text-on-surface">
						{t("pages.home.heroHeadline")
							.split("\n")
							.map((line, i) => (
								<span key={line}>
									{i > 0 && <br />}
									{line.includes("Mais!") ? (
										<span className="italic text-primary">{line}</span>
									) : (
										line
									)}
								</span>
							))}
					</h1>

					<p className="text-body-lg max-w-md border-l-2 border-outline py-2 pl-6 text-on-surface-variant">
						{t("pages.home.heroDescription")}
					</p>

					<div className="mt-2 flex flex-col gap-4 sm:flex-row">
						<Link
							to="/inscricoes"
							className="inline-flex items-center gap-2 bg-primary px-8 py-5 font-display text-xl uppercase text-white transition hover:bg-primary-dark"
						>
							{t("pages.home.enrollBtn")}
							<span className="material-symbols-outlined font-bold">arrow_forward</span>
						</Link>
						<Link
							to="/horarios"
							className="inline-flex items-center gap-2 border border-outline px-8 py-5 font-display text-xl uppercase text-on-surface transition hover:bg-surface-container"
						>
							{t("pages.home.schedulesBtn")}
						</Link>
					</div>
				</div>

				{/* Quick Info Box */}
				<div className="hidden w-80 flex-col gap-6 border border-outline bg-surface/90 p-6 backdrop-blur-sm lg:flex">
					<h3 className="text-label-caps border-b border-outline pb-2 text-on-surface-variant">
						{t("pages.home.nextActivity")}
					</h3>
					<div>
						<p className="text-headline-lg leading-tight text-on-surface">
							{t("pages.home.nextActivityTitle")}
						</p>
						<p className="text-body-md mt-2 text-text-muted">{t("pages.home.nextActivityDesc")}</p>
					</div>
					<Link
						to="/ferias-desportivas"
						className="text-label-caps group flex items-center gap-1 text-primary transition hover:text-primary-dark"
					>
						{t("pages.home.nextActivityLink")}
						<span className="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-1">
							east
						</span>
					</Link>
				</div>
			</div>
		</section>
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
						<span className="text-label-caps text-primary">{t("pages.home.quickLinksLabel")}</span>
					</div>
				</div>

				<div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
					{/* Card 1 - Evaluation form */}
					<QuickLinkCard
						to="https://docs.google.com/forms/d/e/1FAIpQLSfw0Rq1dzqdCe_QgyeGGmPp3Zb1oMYx3cHG4E2WN_qR-yDSFA/viewform?usp=header"
						label={t("pages.home.quickLinkFormLabel")}
						title={t("pages.home.quickLinkFormTitle")}
						action={t("pages.home.quickLinkFormAction")}
						icon="sports_soccer"
					/>

					{/* Card 2 - Equipment (highlighted) */}
					<QuickLinkCard
						to="/inscricoes/equipamentos"
						label={t("pages.home.quickLinkShopLabel")}
						title={t("pages.home.quickLinkShopTitle")}
						action={t("pages.home.quickLinkShopAction")}
						icon="apparel"
						highlighted
					/>

					{/* Card 3 - Férias */}
					<QuickLinkCard
						to="/ferias-desportivas"
						label={t("pages.home.quickLinkHolidaysLabel")}
						title={t("pages.home.quickLinkHolidaysTitle")}
						action={t("pages.home.quickLinkHolidaysAction")}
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
		? "bg-secondary text-white"
		: "border border-outline bg-surface text-on-surface";
	const iconColor = highlighted ? "text-white/20" : "text-primary/10";
	const hoverTitle = highlighted ? "" : "group-hover:text-primary";
	const actionColor = highlighted ? "text-white" : "text-on-surface group-hover:text-primary";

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
				<span className="text-label-caps mb-4 block opacity-70">{label}</span>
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
				<span className="text-label-caps">{action}</span>
				<span className="material-symbols-outlined">arrow_forward</span>
			</div>
		</Link>
	);
}

/* ============ STATS ============ */

function StatsSection() {
	return (
		<section className="relative overflow-hidden border-y border-outline bg-surface-dim py-20">
			{/* Decorative glow */}
			<div className="absolute -right-40 top-1/2 h-96 w-96 -translate-y-1/2 rounded-full bg-primary/5 blur-[100px]" />

			<div className="container relative z-10">
				<div className="grid grid-cols-1 divide-y divide-outline md:grid-cols-3 md:divide-x md:divide-y-0">
					<StatItem
						value={300}
						suffix="+"
						label={t("pages.home.statAthletes")}
						desc={t("pages.home.statAthletesDesc")}
					/>
					<StatItem
						value={8}
						suffix="+"
						label={t("pages.home.statSports")}
						desc={t("pages.home.statSportsDesc")}
					/>
					<StatItem
						value={15}
						suffix="+"
						label={t("pages.home.statYears")}
						desc={t("pages.home.statYearsDesc")}
					/>
				</div>
			</div>
		</section>
	);
}

function StatItem({
	value,
	suffix = "",
	label,
	desc,
}: Readonly<{ value: number; suffix?: string; label: string; desc: string }>) {
	const ref = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const el = ref.current;
		if (!el) return;

		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						animateCounter(el, value, suffix);
						observer.unobserve(el);
					}
				}
			},
			{ threshold: 0.5 },
		);

		observer.observe(el);
		return () => observer.disconnect();
	}, [value, suffix]);

	return (
		<div className="flex flex-col items-center px-4 pt-8 text-center md:pt-0">
			<span
				ref={ref}
				className="text-stat-value text-[64px] leading-none text-primary tabular-nums"
			>
				0
			</span>
			<span className="text-headline-xl mt-2 text-on-surface">{label}</span>
			<p className="text-body-md mt-1 text-text-muted">{desc}</p>
		</div>
	);
}

function animateCounter(el: HTMLSpanElement, target: number, suffix: string) {
	const duration = 2000;
	const stepTime = Math.max(Math.floor(duration / target), 10);
	let current = 0;
	const timer = setInterval(() => {
		current += 1;
		el.innerText = `${current}${current >= target ? suffix : ""}`;
		if (current >= target) {
			clearInterval(timer);
		}
	}, stepTime);
}

/* ============ ACTIVITIES / NEWS ============ */

function ActivitiesSection() {
	return (
		<section className="bg-surface py-20">
			<div className="container">
				{/* Section header */}
				<div className="mb-12 flex flex-col gap-2 border-b border-outline pb-6 md:flex-row md:items-end md:justify-between">
					<div className="flex flex-col gap-1">
						<span className="text-label-caps text-primary">{t("pages.home.sportsLabel")}</span>
						<h2 className="text-headline-xl text-on-surface">{t("pages.home.sportsTitle")}</h2>
					</div>
					<Link
						to="/horarios"
						className="text-label-caps flex items-center gap-2 text-on-surface-variant transition hover:text-primary"
					>
						{t("pages.home.sportsViewSchedules")}
						<span className="material-symbols-outlined text-[16px]">east</span>
					</Link>
				</div>

				{/* Editorial layout */}
				<div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
					{/* Main */}
					<article className="group cursor-pointer lg:col-span-8">
						<Link to="/futsal" className="block">
							<div className="relative mb-6 aspect-video w-full overflow-hidden border border-outline">
								<img
									src="/images/futsal/futsal13.jpeg"
									alt="Futsal ADCCA"
									className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
								/>
								<div className="absolute left-4 top-4 bg-primary px-3 py-1">
									<span className="text-label-caps text-[10px] text-white">
										{t("pages.home.sportsFeaturedBadge")}
									</span>
								</div>
							</div>
							<div className="flex flex-col gap-3">
								<div className="text-label-caps flex items-center gap-4 text-text-muted">
									<span>{t("pages.home.sportsFeaturedMeta")}</span>
									<span className="h-1 w-1 rounded-full bg-outline" />
									<span className="text-primary">{t("navigation.futsal")}</span>
								</div>
								<h3 className="font-display text-[36px] leading-tight text-on-surface transition group-hover:text-primary lg:text-[40px]">
									{t("pages.home.futsalDesc")}
								</h3>
							</div>
						</Link>
					</article>

					{/* Sidebar */}
					<div className="flex flex-col gap-8 lg:col-span-4 lg:border-l lg:border-outline lg:pl-6">
						<SidebarArticle
							to="/danca"
							image="/images/adcca/adcca3.jpeg"
							date={t("navigation.dance")}
							title={t("pages.home.danceDesc")}
						/>
						<SidebarArticle
							to="/voleibol"
							date={t("navigation.volleyball")}
							title={t("pages.home.volleyballDesc")}
						/>
					</div>
				</div>
			</div>
		</section>
	);
}

function SidebarArticle({
	to,
	image,
	date,
	title,
}: Readonly<{ to: string; image?: string; date: string; title: string }>) {
	return (
		<Link to={to} className="group flex cursor-pointer flex-col gap-3">
			{image && (
				<div className="aspect-[16/9] w-full overflow-hidden border border-outline">
					<img
						src={image}
						alt=""
						className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
					/>
				</div>
			)}
			<div className="text-label-caps flex items-center gap-4 text-[10px] text-text-muted">
				<span className="text-primary">{date}</span>
			</div>
			<h4 className="text-headline-lg text-[20px] leading-tight text-on-surface transition group-hover:text-primary">
				{title}
			</h4>
		</Link>
	);
}

/* ============ SPONSORS ============ */

function SponsorsSection() {
	return (
		<section className="border-y border-outline bg-surface py-16">
			<div className="container">
				<h2 className="text-label-caps mb-10 text-center text-text-muted">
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
