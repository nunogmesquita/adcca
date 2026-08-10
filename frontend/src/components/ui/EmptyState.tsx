interface EmptyStateProps {
	message: string;
	className?: string;
	/** "inline" renders a plain text paragraph; "card" wraps in a rounded card with background */
	variant?: "inline" | "card";
}

export function EmptyState({
	message,
	className = "",
	variant = "inline",
}: Readonly<EmptyStateProps>) {
	if (variant === "card") {
		return (
			<div
				className={`rounded-lg bg-bg-light p-6 text-center text-sm text-text-light ${className}`}
			>
				{message}
			</div>
		);
	}
	return <p className={`text-sm text-text-light ${className}`}>{message}</p>;
}
