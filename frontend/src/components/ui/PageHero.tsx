import type React from "react";

type OverlayVariant = "dark" | "primary" | "navy";
type HeroHeight = "tall" | "medium" | "short";

interface PageHeroProps {
	readonly image?: string;
	readonly title: string;
	readonly subtitle?: string;
	readonly label?: string;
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
	tall: "py-28 md:py-40",
	medium: "py-20 md:py-28",
	short: "py-12 md:py-16",
};

export function PageHero({
	image,
	title,
	subtitle,
	label,
	overlay = "primary",
	height = "medium",
	children,
}: PageHeroProps) {
	return (
		<section className="relative overflow-hidden bg-navy">
			{image && (
				<img
					src={image}
					alt=""
					aria-hidden="true"
					className="absolute inset-0 h-full w-full object-cover opacity-60 mix-blend-luminosity"
				/>
			)}
			<div className={`absolute inset-0 ${overlayClasses[overlay]}`} />
			<div className={`container relative z-10 ${heightClasses[height]}`}>
				<div className="flex max-w-3xl flex-col gap-4">
					{label && (
						<span className="text-label-caps text-secondary">
							{label}
						</span>
					)}
					<h1 className="text-display-mobile lg:text-display-lg text-white">
						{title}
					</h1>
					{subtitle && (
						<p className="text-body-lg max-w-xl text-white/80">
							{subtitle}
						</p>
					)}
					{children && <div className="mt-4">{children}</div>}
				</div>
			</div>
		</section>
	);
}
