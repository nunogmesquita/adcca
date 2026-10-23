import { type ReactNode, useId } from "react";
import { Link } from "react-router";
import { t } from "@/i18n";

export type PanelStatus = "loading" | "error" | "ready";

interface PanelProps {
	title: string;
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
				<h2 id={headingId} className="text-base font-semibold text-on-surface">
					{title}
				</h2>
				{action && (
					<Link
						to={action.to}
						className="shrink-0 text-sm font-medium text-primary hover:underline"
					>
						{action.label}
					</Link>
				)}
			</div>
			{status === "loading" && (
				<div className="space-y-3" aria-hidden="true">
					{Array.from({ length: skeletonRows }, (_, i) => (
						<div
							// biome-ignore lint/suspicious/noArrayIndexKey: placeholder lines have no identity
							key={i}
							className="h-4 rounded bg-surface-container motion-safe:animate-pulse"
							style={{ width: `${90 - (i % 3) * 15}%` }}
						/>
					))}
				</div>
			)}
			{status === "error" && (
				<div className="text-sm text-text-light">
					<p>{t("common.panel.loadError")}</p>
					{onRetry && (
						<button
							type="button"
							onClick={onRetry}
							className="mt-2 cursor-pointer font-medium text-primary hover:underline"
						>
							{t("common.panel.retry")}
						</button>
					)}
				</div>
			)}
			{status === "ready" && children}
		</section>
	);
}
