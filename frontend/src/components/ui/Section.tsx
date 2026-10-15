import { type ReactNode, useId } from "react";

type SectionTone = "surface" | "dim" | "navy";
type SectionSpacing = "md" | "lg";

const TONES: Record<SectionTone, string> = {
	surface: "bg-surface text-on-surface",
	dim: "bg-surface-dim text-on-surface",
	navy: "bg-navy text-white",
};

const SPACING: Record<SectionSpacing, string> = {
	md: "py-12 md:py-16",
	lg: "py-16 md:py-24",
};

interface SectionProps {
	/** Visible heading; also names the section for assistive technology. */
	readonly title?: string;
	/** Short paragraph under the title. */
	readonly intro?: ReactNode;
	/** Heading style: "display" for the condensed capitals, "plain" for a quieter sentence-case title. */
	readonly titleStyle?: "display" | "plain";
	readonly tone?: SectionTone;
	readonly spacing?: SectionSpacing;
	/** Extra classes for the content container, e.g. a narrower max width. */
	readonly className?: string;
	readonly id?: string;
	readonly children: ReactNode;
}

/** A page band: background tone, vertical rhythm, the site container and an optional heading. */
export function Section({
	title,
	intro,
	titleStyle = "display",
	tone = "surface",
	spacing = "lg",
	className = "",
	id,
	children,
}: SectionProps) {
	const headingId = useId();
	return (
		<section
			id={id}
			aria-labelledby={title ? headingId : undefined}
			className={`${TONES[tone]} ${SPACING[spacing]}`}
		>
			<div className={`container ${className}`}>
				{title && (
					<SectionHeader
						id={headingId}
						title={title}
						intro={intro}
						titleStyle={titleStyle}
						onDark={tone === "navy"}
					/>
				)}
				{children}
			</div>
		</section>
	);
}

interface SectionHeaderProps {
	readonly title: string;
	readonly intro?: ReactNode;
	readonly titleStyle?: "display" | "plain";
	readonly onDark?: boolean;
	readonly id?: string;
}

/** Section heading with an optional intro, left aligned and kept to a readable width. */
export function SectionHeader({
	title,
	intro,
	titleStyle = "display",
	onDark = false,
	id,
}: SectionHeaderProps) {
	return (
		<header className="mb-8 max-w-2xl md:mb-10">
			<h2 id={id} className={titleStyle === "display" ? "text-headline-xl" : "text-headline-lg"}>
				{title}
			</h2>
			{intro && (
				<p className={`text-body-lg mt-3 ${onDark ? "text-white/80" : "text-on-surface-variant"}`}>
					{intro}
				</p>
			)}
		</header>
	);
}
