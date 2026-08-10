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
					<span
						className="inline-flex cursor-not-allowed items-center gap-2 bg-outline px-8 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-on-surface-variant opacity-60"
						aria-disabled="true"
					>
						{primaryAction.label}
						<span className="material-symbols-outlined text-[16px]">arrow_forward</span>
					</span>
				) : (
					<Link
						to={primaryAction.to}
						className="inline-flex items-center gap-2 bg-secondary px-8 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-secondary-dark"
					>
						{primaryAction.label}
						<span className="material-symbols-outlined text-[16px]">arrow_forward</span>
					</Link>
				)}
				{secondaryAction && (
					<Link
						to={secondaryAction.to}
						className={`inline-flex items-center gap-2 border px-8 py-4 font-mono text-xs font-semibold uppercase tracking-widest transition ${
							isNavy
								? "border-white/40 text-white hover:bg-white/10"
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
