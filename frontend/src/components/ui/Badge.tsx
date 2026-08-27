import type { ReactNode } from "react";

type BadgeVariant = "primary" | "amber" | "green" | "red" | "gray" | "purple" | "blue";

interface BadgeProps {
	variant?: BadgeVariant;
	children: ReactNode;
	className?: string;
	title?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
	primary: "bg-primary/10 text-primary",
	amber: "bg-status-warning-bg text-status-warning-text",
	green: "bg-status-success-bg text-status-success-text",
	red: "bg-status-danger-bg text-status-danger-text",
	gray: "bg-status-neutral-bg text-status-neutral-text",
	purple: "bg-status-info-bg text-status-info-text",
	blue: "bg-status-accent-bg text-status-accent-text",
};

export function Badge({
	variant = "primary",
	children,
	className = "",
	title,
}: Readonly<BadgeProps>) {
	return (
		<span
			className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${variantClasses[variant]} ${className}`}
			title={title}
		>
			{children}
		</span>
	);
}
