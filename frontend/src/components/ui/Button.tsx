import type { ButtonHTMLAttributes, ReactNode } from "react";
import { type ButtonSize, type ButtonVariant, buttonClasses } from "./buttonStyles";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: ButtonVariant;
	size?: ButtonSize;
	loading?: boolean;
	loadingText?: string;
	children: ReactNode;
}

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
			className={buttonClasses(variant, size, className)}
			{...props}
		>
			{loading ? (loadingText ?? children) : children}
		</button>
	);
}
