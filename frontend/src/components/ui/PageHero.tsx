import type React from "react";
import { ResponsiveImage } from "./ResponsiveImage";

type HeroHeight = "tall" | "medium" | "short" | "compact";

interface PageHeroProps {
	readonly image?: string;
	readonly title: React.ReactNode;
	readonly subtitle?: React.ReactNode;
	/** Short fact above the title (e.g. the season); leave out rather than repeat the title. */
	readonly label?: string;
	readonly height?: HeroHeight;
	readonly children?: React.ReactNode;
	readonly aside?: React.ReactNode;
}

const heightClasses: Record<HeroHeight, string> = {
	tall: "pb-16 pt-32 md:pb-24 md:pt-48",
	medium: "pb-12 pt-24 md:pb-16 md:pt-36",
	short: "py-10 md:py-14",
	// Form pages: a slim title bar so the form starts near the top of the screen.
	compact: "py-6 md:py-8",
};

/** Page title band: a full-colour photo under a navy gradient, the title in the display face. */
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
		<section className="relative isolate overflow-hidden bg-navy">
			{image && (
				<>
					<ResponsiveImage
						src={image}
						priority
						aria-hidden="true"
						className="absolute inset-0 -z-10 h-full w-full object-cover"
					/>
					<div className="absolute inset-0 -z-10 bg-gradient-to-t from-navy via-navy/75 to-navy/30 md:bg-gradient-to-r md:from-navy/95 md:via-navy/70 md:to-navy/20" />
				</>
			)}
			<div className={`container ${heightClasses[height]}`}>
				<div className={aside ? "grid grid-cols-1 gap-8 md:grid-cols-12 md:items-end" : ""}>
					<div
						className={`flex flex-col ${height === "compact" ? "gap-1" : "gap-4"} ${aside ? "md:col-span-8" : "max-w-3xl"}`}
					>
						{label && (
							<p className="text-label inline-flex items-center gap-2 text-white/90">
								<span className="h-2.5 w-2.5 bg-primary" aria-hidden="true" />
								{label}
							</p>
						)}
						<h1
							className={`${height === "compact" ? "text-headline-xl" : "text-display"} text-white`}
						>
							{title}
						</h1>
						{subtitle && (
							<p
								className={`${height === "compact" ? "text-body-md" : "text-body-lg"} max-w-xl text-white/85`}
							>
								{subtitle}
							</p>
						)}
						{children && <div className="mt-4">{children}</div>}
					</div>
					{aside && <div className="flex md:col-span-4 md:justify-end">{aside}</div>}
				</div>
			</div>
		</section>
	);
}
