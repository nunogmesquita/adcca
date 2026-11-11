import type { ReactNode } from "react";
import { Icon } from "./Icon";

interface EmptyStateProps {
	message: string;
	/** Optional call to action rendered under the message (card variant only) */
	action?: ReactNode;
	className?: string;
	/**
	 * "inline": a centred text block (an empty table or page). "section": one muted line at the
	 * start of a record section or dashboard panel. "card": a prominent card with an icon.
	 */
	variant?: "inline" | "section" | "card";
}

export function EmptyState({
	message,
	className = "",
	variant = "inline",
	action,
}: Readonly<EmptyStateProps>) {
	if (variant === "card") {
		return (
			<div
				className={`flex flex-col items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-container p-10 text-center ${className}`}
			>
				<Icon name="inbox" size={40} className="text-text-muted" />
				<p className="text-body-md font-medium text-on-surface-variant">{message}</p>
				{action}
			</div>
		);
	}
	if (variant === "section") {
		return <p className={`text-sm text-text-light ${className}`}>{message}</p>;
	}
	return (
		<p className={`py-6 text-center text-body-md text-on-surface-variant ${className}`}>
			{message}
		</p>
	);
}
