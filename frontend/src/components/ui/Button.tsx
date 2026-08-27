import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "destructive" | "outline" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: ButtonVariant;
	size?: ButtonSize;
	loading?: boolean;
	loadingText?: string;
	children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
	primary: "bg-primary text-white hover:bg-primary-dark disabled:opacity-50",
	secondary: "bg-secondary text-white hover:bg-secondary-dark disabled:opacity-50",
	danger:
		"border border-status-danger-text/30 text-status-danger-text hover:bg-status-danger-bg disabled:opacity-50",
	destructive: "bg-red-600 text-white hover:bg-red-700 disabled:opacity-50",
	outline:
		"border border-outline bg-surface text-on-surface hover:bg-surface-dim disabled:opacity-50",
	ghost: "text-text-muted hover:text-primary hover:bg-surface-dim disabled:opacity-50",
};

const sizeClasses: Record<ButtonSize, string> = {
	sm: "px-3 py-1.5 text-xs",
	md: "px-5 py-2.5 text-sm",
	lg: "px-7 py-3.5 text-sm",
};

export function Button({
	variant = "primary",
	size = "md",
	loading = false,
	loadingText,
	children,
	className = "",
	disabled,
	...props
}: Readonly<ButtonProps>) {
	return (
		<button
			type="button"
			disabled={disabled || loading}
			className={`font-body font-semibold uppercase tracking-widest transition cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
			{...props}
		>
			{loading ? (loadingText ?? children) : children}
		</button>
	);
}
