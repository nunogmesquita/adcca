export type ButtonVariant =
	| "primary"
	| "secondary"
	| "danger"
	| "destructive"
	| "outline"
	| "inverse"
	| "dark"
	| "ghost";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const BASE =
	"inline-flex items-center justify-center gap-2 text-center font-body font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const VARIANTS: Record<ButtonVariant, string> = {
	primary: "bg-primary text-white hover:bg-primary-dark",
	// Navy on orange (6.5:1); white on orange is only 2.2:1.
	secondary: "bg-secondary text-navy hover:bg-secondary-dark",
	danger: "border border-status-danger-text/30 text-status-danger-text hover:bg-status-danger-bg",
	destructive: "bg-destructive text-white hover:bg-destructive-dark",
	outline: "border border-outline bg-surface text-on-surface hover:bg-surface-dim",
	// For dark backgrounds (navy sections, photo heroes).
	inverse: "border border-white/50 text-white hover:bg-white/10 focus-visible:outline-white",
	// Navy, for actions on orange backgrounds.
	dark: "bg-navy text-white hover:bg-navy-light",
	ghost: "text-text-muted hover:text-primary hover:bg-surface-dim",
};

// md and lg keep a 44 px minimum height so they are comfortable touch targets; sm stays compact
// for a mouse and grows to 44 px on touch screens.
const SIZES: Record<ButtonSize, string> = {
	sm: "px-3 py-1.5 text-xs pointer-coarse:min-h-11",
	md: "min-h-11 px-5 py-2.5 text-sm",
	lg: "min-h-12 px-7 py-3.5 text-base",
	// Square, the height of a form field.
	icon: "h-11 w-11 shrink-0 p-0",
};

/** Class list shared by Button and ButtonLink, so a link and a button look the same. */
export function buttonClasses(
	variant: ButtonVariant = "primary",
	size: ButtonSize = "md",
	className = "",
): string {
	return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`.trim();
}
