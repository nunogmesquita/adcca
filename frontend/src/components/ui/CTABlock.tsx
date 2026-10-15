import { ButtonLink } from "./ButtonLink";
import { buttonClasses } from "./buttonStyles";

interface CTAAction {
	readonly label: string;
	readonly to: string;
}

interface CTABlockProps {
	readonly title: string;
	readonly description?: string;
	readonly primaryAction: CTAAction;
	readonly secondaryAction?: CTAAction;
	readonly variant?: "light" | "navy";
	readonly disabled?: boolean;
}

export function CTABlock({
	title,
	description,
	primaryAction,
	secondaryAction,
	variant = "light",
	disabled = false,
}: CTABlockProps) {
	const isNavy = variant === "navy";

	return (
		<div
			className={`p-8 text-center md:p-12 ${
				isNavy ? "bg-navy" : "border border-outline bg-surface-dim"
			}`}
		>
			<h2 className={`text-headline-xl ${isNavy ? "text-white" : "text-primary"}`}>{title}</h2>
			{description && (
				<p className={`text-body-md mt-4 ${isNavy ? "text-white/70" : "text-on-surface-variant"}`}>
					{description}
				</p>
			)}
			<div className="mt-8 flex flex-wrap justify-center gap-4">
				{disabled ? (
					<span className={buttonClasses("outline", "lg", "opacity-60")} aria-disabled="true">
						{primaryAction.label}
					</span>
				) : (
					<ButtonLink to={primaryAction.to} variant="secondary" size="lg">
						{primaryAction.label}
						<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
							arrow_forward
						</span>
					</ButtonLink>
				)}
				{secondaryAction && (
					<ButtonLink to={secondaryAction.to} variant={isNavy ? "inverse" : "outline"} size="lg">
						{secondaryAction.label}
					</ButtonLink>
				)}
			</div>
		</div>
	);
}
