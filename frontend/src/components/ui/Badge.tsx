import type { ReactNode } from "react";

type BadgeVariant = "primary" | "amber" | "green" | "red" | "gray";

interface BadgeProps {
	variant?: BadgeVariant;
	children: ReactNode;
	className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
	primary: "bg-primary/10 text-primary",
	amber: "bg-amber-100 text-amber-700",
	green: "bg-green-100 text-green-700",
	red: "bg-red-100 text-red-700",
	gray: "bg-gray-100 text-gray-600",
};

export function Badge({ variant = "primary", children, className = "" }: Readonly<BadgeProps>) {
	return (
		<span
			className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${variantClasses[variant]} ${className}`}
		>
			{children}
		</span>
	);
}
