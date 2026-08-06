import { Link } from "react-router";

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
}

export function CTABlock({
	title,
	description,
	primaryAction,
	secondaryAction,
	variant = "light",
}: CTABlockProps) {
	const wrapperClass =
		variant === "navy"
			? "rounded-2xl bg-navy p-8 text-center md:p-12"
			: "rounded-2xl border border-border bg-bg-light p-8 text-center md:p-12";

	const titleClass =
		variant === "navy"
			? "font-sport text-2xl font-bold uppercase tracking-tight text-white md:text-3xl"
			: "font-sport text-2xl font-bold uppercase tracking-tight text-primary md:text-3xl";

	const descClass =
		variant === "navy" ? "mt-3 text-sm text-white/75" : "mt-3 text-sm text-text-light";

	return (
		<div className={wrapperClass}>
			<h2 className={titleClass}>{title}</h2>
			{description && <p className={descClass}>{description}</p>}
			<div className="mt-6 flex flex-wrap justify-center gap-3">
				<Link
					to={primaryAction.to}
					className="rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark hover:shadow-lg"
				>
					{primaryAction.label}
				</Link>
				{secondaryAction && (
					<Link
						to={secondaryAction.to}
						className={`rounded-lg border-2 px-7 py-3 text-sm font-semibold transition ${
							variant === "navy"
								? "border-white/40 text-white hover:bg-white/15"
								: "border-primary text-primary hover:bg-primary hover:text-white"
						}`}
					>
						{secondaryAction.label}
					</Link>
				)}
			</div>
		</div>
	);
}
