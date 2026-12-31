export type ButtonVariant =
	| "primary"
	| "secondary"
	| "danger"
	| "destructive"
	| "outline"
	| "inverse"
	| "dark"
	| "ghost"
	| "ghostDanger"
	| "link"
	| "linkMuted"
	| "linkDanger";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const BASE =
	"inline-flex items-center justify-center gap-2 text-center font-body font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const VARIANTS: Record<ButtonVariant, string> = {
	primary: "bg-primary text-white hover:bg-primary-dark",
	// danger is the outlined "remove this" beside other actions; destructive is the filled
	// confirm button of a dialog that deletes, so the final step stands out.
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
	// Its neighbour that removes something: the same size and weight, in red.
	ghostDanger: "text-status-danger-text hover:bg-status-danger-bg",
	// An action that reads as text inside a row or sentence ("Reenviar email", "Ver mais").
	link: "text-primary underline-offset-2 hover:underline",
	// The same, for secondary actions that should not draw the eye until hovered.
	linkMuted: "text-text-light underline-offset-2 hover:text-primary hover:underline",
	// A text link that removes or cancels something.
	linkDanger: "text-status-danger-text underline-offset-2 hover:underline",
};

// A text link keeps its text's place: no padding with a mouse, a 44 px tap area on touch screens.
const LINK_SIZES: Record<ButtonSize, string> = {
	sm: "text-xs pointer-coarse:min-h-11 pointer-coarse:px-1",
	md: "text-sm pointer-coarse:min-h-11 pointer-coarse:px-1",
	lg: "text-base pointer-coarse:min-h-12 pointer-coarse:px-1",
	icon: "h-11 w-11 shrink-0 p-0",
};

// Every button is at least 44 px high, as tall as a field; sm only takes less room to the sides.
// The public site keeps its compact sm.
const SIZES: Record<ButtonSize, string> = {
	sm: "min-h-11 px-3.5 text-sm in-[.public-site]:min-h-0 in-[.public-site]:px-3 in-[.public-site]:py-1.5 in-[.public-site]:text-xs in-[.public-site]:pointer-coarse:min-h-11",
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
	if (variant === "link" || variant === "linkMuted" || variant === "linkDanger") {
		// Medium weight, so the link sits in a line of text without shouting.
		const base = BASE.replace("font-semibold", "font-medium");
		return `${base} ${VARIANTS[variant]} ${LINK_SIZES[size]} ${className}`.trim();
	}
	return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`.trim();
}
