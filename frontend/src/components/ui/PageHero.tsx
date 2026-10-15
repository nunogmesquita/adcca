import type React from "react";
import { ResponsiveImage } from "./ResponsiveImage";

type HeroHeight = "tall" | "medium" | "short";

interface PageHeroProps {
	readonly image?: string;
	readonly title: React.ReactNode;
	readonly subtitle?: React.ReactNode;
	readonly label?: string;
	readonly height?: HeroHeight;
	readonly children?: React.ReactNode;
	readonly aside?: React.ReactNode;
}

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
	height = "medium",
	children,
	aside,
}: PageHeroProps) {
	return (
		<section className="relative overflow-hidden bg-navy">
			{image && (
				<ResponsiveImage
					src={image}
					priority
					aria-hidden="true"
					className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity"
				/>
			)}
			<div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/80 to-transparent" />
			<div className={`container relative z-10 ${heightClasses[height]}`}>
				<div className={aside ? "grid grid-cols-1 gap-8 md:grid-cols-12" : ""}>
					<div className={`flex flex-col gap-4 ${aside ? "md:col-span-8" : "max-w-3xl"}`}>
						{label && <span className="text-label-caps text-secondary">{label}</span>}
						<h1 className="text-display-mobile lg:text-display-lg text-white">{title}</h1>
						{subtitle && <p className="text-body-lg max-w-xl text-white/80">{subtitle}</p>}
						{children && <div className="mt-4">{children}</div>}
					</div>
					{aside && <div className="flex items-end justify-end md:col-span-4">{aside}</div>}
				</div>
			</div>
		</section>
	);
}
