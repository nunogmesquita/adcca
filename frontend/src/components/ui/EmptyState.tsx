interface EmptyStateProps {
	message: string;
	className?: string;
	/** "inline" renders a centered text block; "card" wraps in a prominent card with icon and background */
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
				className={`flex flex-col items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-container p-10 text-center ${className}`}
			>
				<span className="material-symbols-outlined text-[40px] text-text-muted" aria-hidden="true">
					inbox
				</span>
				<p className="text-body-md font-medium text-on-surface-variant">{message}</p>
			</div>
		);
	}
	return (
		<p className={`py-6 text-center text-body-md text-on-surface-variant ${className}`}>
			{message}
		</p>
	);
}
