interface EmptyStateProps {
	message: string;
	className?: string;
}

export function EmptyState({ message, className = "" }: Readonly<EmptyStateProps>) {
	return <p className={`text-sm text-text-light ${className}`}>{message}</p>;
}
