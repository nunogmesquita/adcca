import type React from "react";

type OverlayVariant = "dark" | "primary" | "navy";
type HeroHeight = "tall" | "medium" | "short";

interface PageHeroProps {
	readonly image?: string;
	readonly title: string;
	readonly subtitle?: string;
	readonly overlay?: OverlayVariant;
	readonly height?: HeroHeight;
	readonly children?: React.ReactNode;
}

const overlayClasses: Record<OverlayVariant, string> = {
	dark: "overlay-dark",
	primary: "overlay-primary",
	navy: "overlay-navy",
};

const heightClasses: Record<HeroHeight, string> = {
	tall: "py-28 md:py-36",
	medium: "py-16 md:py-24",
	short: "py-10 md:py-14",
};

export function PageHero({
	image,
	title,
	subtitle,
	overlay = "primary",
	height = "medium",
	children,
}: PageHeroProps) {
	return (
		<section className="section-angle-bottom relative overflow-hidden bg-primary">
			{image && (
				<img
					src={image}
					alt=""
					aria-hidden="true"
					className="absolute inset-0 h-full w-full object-cover"
				/>
			)}
			<div className={`absolute inset-0 ${overlayClasses[overlay]}`} />
			<div className={`container relative z-10 text-center ${heightClasses[height]}`}>
				<h1 className="font-sport text-3xl font-extrabold uppercase tracking-tight text-white md:text-5xl lg:text-6xl">
					{title}
				</h1>
				{subtitle && (
					<p className="mt-2 font-heading text-base text-white/85 md:text-lg">{subtitle}</p>
				)}
				{children && <div className="mt-6">{children}</div>}
			</div>
		</section>
	);
}
