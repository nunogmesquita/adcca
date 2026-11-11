import type { ReactNode } from "react";
import { Icon } from "./Icon";

interface EmptyStateProps {
	message: string;
	/** Optional call to action rendered under the message (card variant only) */
	action?: ReactNode;
	className?: string;
	/** "inline" renders a centered text block; "card" wraps in a prominent card with icon and background */
	variant?: "inline" | "card";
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
	return (
		<p className={`py-6 text-center text-body-md text-on-surface-variant ${className}`}>
			{message}
		</p>
	);
}
