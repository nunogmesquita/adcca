import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { CTABlock } from "@/components/ui";
import { NewsSection } from "@/features/home/NewsSection";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { useSwipe } from "@/hooks/useSwipe";
import { t } from "@/i18n";

export function HomePage() {
	const { season } = useActiveSeason();
	const s = season ?? "";
	return (
		<div>
			{/* Hero */}
			<HeroSection />

			{/* Quick Links */}
			<QuickLinksSection />

			{/* Stats */}
			<StatsSection />

			{/* News editorial */}
			<NewsSection />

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

/* ============ HERO ============ */

const HERO_IMAGES = [
	"/images/adcca/adcca2.jpeg",
	"/images/adcca/adcca1.jpeg",
	"/images/adcca/adcca8.jpeg",
];
const HERO_AUTO_ROTATE_MS = 6000;

function HeroSection() {
	const [activeIndex, setActiveIndex] = useState(0);
	const [paused, setPaused] = useState(false);
	const { season } = useActiveSeason();
	const s = season ?? "";

	useEffect(() => {
		if (paused) return;
		const timer = window.setInterval(() => {
			setActiveIndex((current) => (current + 1) % HERO_IMAGES.length);
		}, HERO_AUTO_ROTATE_MS);
		return () => window.clearInterval(timer);
	}, [paused]);

	const goNext = useCallback(() => {
		setActiveIndex((current) => (current + 1) % HERO_IMAGES.length);
	}, []);

	const goPrev = useCallback(() => {
		setActiveIndex((current) => (current - 1 + HERO_IMAGES.length) % HERO_IMAGES.length);
	}, []);

	const { onTouchStart, onTouchEnd } = useSwipe({ onSwipeLeft: goNext, onSwipeRight: goPrev });

	return (
		<section
			className="relative flex min-h-[85vh] w-full items-end overflow-hidden bg-navy"
			onMouseEnter={() => setPaused(true)}
			onMouseLeave={() => setPaused(false)}
			onTouchStart={onTouchStart}
			onTouchEnd={onTouchEnd}
			aria-roledescription="carousel"
			aria-label={t("pages.home.carouselLabel")}
		>
			{/* BG Image Carousel */}
			<div className="absolute inset-0 z-0">
				{HERO_IMAGES.map((src, index) => (
					<img
						key={src}
						src={src}
						alt=""
						aria-hidden="true"
						className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
							index === activeIndex ? "opacity-100" : "opacity-0"
						}`}
					/>
				))}
				<div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/60 to-navy/30" />
			</div>

			{/* Navigation arrows */}
			<button
				type="button"
				onClick={goPrev}
				aria-label={t("pages.home.carouselPrev")}
				className="absolute left-4 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/20 backdrop-blur-sm transition hover:bg-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
			>
				<span className="material-symbols-outlined text-[24px] leading-none text-white">
					chevron_left
				</span>
			</button>
			<button
				type="button"
				onClick={goNext}
				aria-label={t("pages.home.carouselNext")}
				className="absolute right-4 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/20 backdrop-blur-sm transition hover:bg-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
			>
				<span className="material-symbols-outlined text-[24px] leading-none text-white">
					chevron_right
				</span>
			</button>

			<div className="container relative z-10 flex flex-col gap-8 py-20 md:flex-row md:items-end md:justify-between">
				{/* Main content */}
				<div className="flex flex-1 flex-col items-start gap-6">
					{/* Badge */}
					<div className="inline-flex items-center gap-2 bg-primary px-4 py-2">
						<span className="relative flex h-3 w-3">
							<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary opacity-75" />
							<span className="relative inline-flex h-3 w-3 rounded-full bg-secondary" />
						</span>
						<span className="text-label-caps text-white">
							{t("pages.home.heroBadge", { season: s })}
						</span>
					</div>

					<h1 className="text-display-mobile lg:text-display-lg text-white">
						{t("pages.home.heroHeadline")
							.split("\n")
							.map((line, i) => (
								<span key={line}>
									{i > 0 && <br />}
									{line.includes("Mais!") ? (
										<span className="italic text-secondary">{line}</span>
									) : (
										line
									)}
								</span>
							))}
					</h1>

					<p className="text-body-lg max-w-xl border-l-2 border-secondary py-2 pl-6 text-white/80">
						{t("pages.home.heroDescription")}
					</p>

					<div className="mt-2 flex flex-col gap-4 sm:flex-row">
						<Link
							to="/inscricoes"
							className="inline-flex items-center gap-2 bg-primary px-8 py-5 font-display text-xl uppercase text-white transition hover:bg-primary-dark"
						>
							{t("pages.home.enrollBtn", { season: s })}
							<span className="material-symbols-outlined font-bold">arrow_forward</span>
						</Link>
						<Link
							to="/horarios"
							className="inline-flex items-center gap-2 border border-white/30 px-8 py-5 font-display text-xl uppercase text-white transition hover:bg-white/10"
						>
							{t("pages.home.schedulesBtn")}
						</Link>
					</div>
				</div>

				{/* Quick Info Box */}
				<div className="hidden w-80 flex-col gap-6 border border-white/20 bg-navy/80 p-6 backdrop-blur-sm lg:flex">
					<h3 className="text-label-caps border-b border-white/20 pb-2 text-white/70">
						{t("pages.home.nextActivity")}
					</h3>
					<div>
						<p className="text-headline-lg leading-tight text-white">
							{t("pages.home.nextActivityTitle")}
						</p>
						<p className="text-body-md mt-2 text-white/70">{t("pages.home.nextActivityDesc")}</p>
					</div>
					<Link
						to="/ferias-desportivas"
						className="text-label-caps group flex items-center gap-1 text-secondary transition hover:text-secondary-dark"
					>
						{t("pages.home.nextActivityLink")}
						<span className="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-1">
							east
						</span>
					</Link>
				</div>
			</div>

			{/* Dot indicators */}
			<div
				className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2"
				role="tablist"
				aria-label={t("pages.home.carouselNav")}
			>
				{HERO_IMAGES.map((src, index) => (
					<button
						key={src}
						type="button"
						role="tab"
						aria-selected={index === activeIndex}
						aria-label={t("admin.birthdays.imageAriaLabel", { index: String(index + 1) })}
						onClick={() => setActiveIndex(index)}
						className={`h-2.5 rounded-full transition-all duration-300 ${
							index === activeIndex ? "w-8 bg-white" : "w-2.5 bg-white/40 hover:bg-white/60"
						}`}
					/>
				))}
			</div>
		</section>
	);
}

/* ============ QUICK LINKS ============ */

function QuickLinksSection() {
	const { season } = useActiveSeason();
	const s = season ?? "";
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
						title={t("pages.home.quickLinkFormTitle", { season: s })}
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
				<h2 className="text-label-caps mb-10 text-center text-text-muted">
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
