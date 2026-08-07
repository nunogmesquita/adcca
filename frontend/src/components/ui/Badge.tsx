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
	amber: "bg-amber-100 text-amber-700",
	green: "bg-green-100 text-green-700",
	red: "bg-red-100 text-red-700",
	gray: "bg-gray-100 text-gray-600",
	purple: "bg-purple-100 text-purple-700",
	blue: "bg-blue-100 text-blue-700",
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
