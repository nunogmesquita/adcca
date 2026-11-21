import type { ButtonHTMLAttributes } from "react";
import { Icon } from "./Icon";

interface IconButtonProps
	extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label"> {
	/** Material Symbols name. */
	readonly icon: string;
	/** What it does ("Remover Ana"); read by screen readers and shown as the tooltip. */
	readonly label: string;
	/** danger reddens on hover, for remove and delete; primary for other row actions. */
	readonly tone?: "neutral" | "primary" | "danger";
	/** sm sits inside a row (32 px with a mouse); md stands beside form fields. Both are 44 px on touch. */
	readonly size?: "sm" | "md";
	/** A thin border, when the button stands alone beside a form field. */
	readonly bordered?: boolean;
}

const TONES = {
	neutral: "hover:text-on-surface",
	primary: "hover:text-primary",
	danger: "hover:text-status-danger-text",
} as const;

const SIZES = {
	sm: "h-8 w-8 pointer-coarse:h-11 pointer-coarse:w-11",
	md: "h-11 w-11",
} as const;

/** The IconButton look, for a router Link that is an icon too. */
export function iconButtonClasses(
	tone: keyof typeof TONES = "neutral",
	size: keyof typeof SIZES = "sm",
	bordered = false,
): string {
	return `inline-flex shrink-0 cursor-pointer items-center justify-center rounded text-text-light transition hover:bg-surface-dim focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${TONES[tone]} ${SIZES[size]} ${bordered ? "border border-border" : ""}`.trim();
}

/**
 * An action shown only as an icon inside a row or card (remove, edit, expand), the same in every
 * portal. It always carries a label for screen readers and a tooltip for the mouse.
 */
export function IconButton({
	icon,
	label,
	tone = "neutral",
	size = "sm",
	bordered = false,
	className = "",
	title,
	...props
}: Readonly<IconButtonProps>) {
	return (
		<button
			type="button"
			aria-label={label}
			title={title ?? label}
			className={`${iconButtonClasses(tone, size, bordered)} ${className}`.trim()}
			{...props}
		>
			<Icon name={icon} size={18} />
		</button>
	);
}
