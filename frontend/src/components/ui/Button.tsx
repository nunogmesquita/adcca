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
	danger: "border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-50",
	destructive: "bg-red-600 text-white hover:bg-red-700 disabled:opacity-50",
	outline: "border border-border bg-white text-text hover:bg-bg-light disabled:opacity-50",
	ghost: "text-text-light hover:text-primary hover:bg-bg-light disabled:opacity-50",
};

const sizeClasses: Record<ButtonSize, string> = {
	sm: "px-3 py-1.5 text-xs",
	md: "px-4 py-2 text-sm",
	lg: "px-6 py-3 text-base",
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
			className={`rounded-lg font-semibold transition cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
			{...props}
		>
			{loading ? (loadingText ?? children) : children}
		</button>
	);
}
