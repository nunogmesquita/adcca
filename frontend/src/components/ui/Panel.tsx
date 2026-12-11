import { type ReactNode, useId } from "react";
import { Link } from "react-router";
import { LoadError } from "./LoadError";
import { LoadingState } from "./LoadingState";

export type PanelStatus = "loading" | "error" | "ready";

interface PanelProps {
	title: string;
	/** An InfoTip beside the title, to say what the card is for. */
	info?: ReactNode;
	/** A link to the full page behind the panel. */
	action?: { label: string; to: string };
	/** Loading shows placeholder lines; error shows a message with a retry. */
	status?: PanelStatus;
	onRetry?: () => void;
	/** How many placeholder lines to draw while loading. */
	skeletonRows?: number;
	className?: string;
	children?: ReactNode;
}

/**
 * A titled card that loads its own data. While loading it keeps its shape with placeholder lines,
 * so the page doesn't jump; a failure stays inside the card, so the rest of the page still works.
 */
export function Panel({
	title,
	info,
	action,
	status = "ready",
	onRetry,
	skeletonRows = 3,
	className = "",
	children,
}: Readonly<PanelProps>) {
	const headingId = useId();
	return (
		<section
			aria-labelledby={headingId}
			aria-busy={status === "loading"}
			className={`flex flex-col rounded-xl border border-border bg-surface p-4 sm:p-5 ${className}`}
		>
			<div className="mb-3 flex items-baseline justify-between gap-3">
				<div className="flex items-center gap-2">
					<h2 id={headingId} className="text-base font-semibold text-on-surface">
						{title}
					</h2>
					{info}
				</div>
				{action && (
					<Link
						to={action.to}
						className="shrink-0 text-sm font-medium text-primary hover:underline"
					>
						{action.label}
					</Link>
				)}
			</div>
			{status === "loading" && <LoadingState rows={skeletonRows} />}
			{status === "error" && <LoadError onRetry={onRetry} />}
			{status === "ready" && children}
		</section>
	);
}
