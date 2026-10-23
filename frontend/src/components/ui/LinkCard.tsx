import type { ReactNode } from "react";
import { Link } from "react-router";

interface LinkCardProps {
	/** App route, or an external URL (opens in a new tab). */
	readonly to?: string;
	/** Use instead of `to` when the card is a choice within the page rather than a link. */
	readonly onClick?: () => void;
	readonly title: string;
	/** Material Symbols icon name. */
	readonly icon: string;
	/** Short category above the title, e.g. "Loja online". */
	readonly eyebrow?: string;
	readonly description?: ReactNode;
	/** What happens on click, e.g. "Encomendar". */
	readonly action: string;
	/** "accent" fills the card in orange (navy text) to single out one option. */
	readonly tone?: "default" | "accent";
	/**
	 * Line the title, description and action up with sibling cards: the card spans three rows of
	 * its parent's grid (subgrid), so the parent list item must be `row-span-3 grid grid-rows-subgrid`.
	 */
	readonly aligned?: boolean;
	readonly className?: string;
}

const TONES = {
	default: {
		card: "border border-outline bg-surface text-on-surface hover:border-primary",
		icon: "bg-primary/10 text-primary",
		muted: "text-on-surface-variant",
		action: "text-primary",
	},
	accent: {
		card: "bg-secondary text-navy hover:bg-secondary-dark",
		icon: "bg-navy/10 text-navy",
		muted: "text-navy/80",
		action: "text-navy",
	},
} as const;

/**
 * A whole card that is one link (or, with onClick, one button): icon, title, a line of context and
 * the action it leads to.
 */
export function LinkCard({
	to,
	onClick,
	title,
	icon,
	eyebrow,
	description,
	action,
	tone = "default",
	aligned = false,
	className = "",
}: LinkCardProps) {
	const styles = TONES[tone];
	const external = Boolean(to && /^https?:/.test(to));
	const layout = aligned
		? "row-span-3 grid grid-cols-[auto_1fr] grid-rows-subgrid gap-x-4 gap-y-1"
		: "flex h-full gap-4";
	const classes = `group ${layout} p-5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-6 ${styles.card} ${className}`;
	const content = (
		<>
			<span
				className={`flex h-12 w-12 shrink-0 items-center justify-center ${aligned ? "row-span-3" : ""} ${styles.icon}`}
				aria-hidden="true"
			>
				<span className="material-symbols-outlined text-[26px]">{icon}</span>
			</span>
			<span className={aligned ? "contents" : "flex min-w-0 flex-1 flex-col"}>
				<span className="flex flex-col">
					{eyebrow && <span className={`text-label ${styles.muted}`}>{eyebrow}</span>}
					<span className="text-headline-sm mt-0.5">{title}</span>
				</span>
				{description ? (
					<span className={`text-body-sm mt-1 ${styles.muted}`}>{description}</span>
				) : (
					aligned && <span />
				)}
				<span
					className={`text-label mt-4 inline-flex items-center gap-1 ${aligned ? "self-end justify-self-start" : ""} ${styles.action}`}
				>
					{action}
					<span
						className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
						aria-hidden="true"
					>
						arrow_forward
					</span>
				</span>
			</span>
		</>
	);

	if (!to) {
		return (
			<button
				type="button"
				onClick={onClick}
				className={`${classes} w-full cursor-pointer text-justify`}
			>
				{content}
			</button>
		);
	}

	return external ? (
		<a href={to} target="_blank" rel="noopener noreferrer" className={classes}>
			{content}
		</a>
	) : (
		<Link to={to} className={classes}>
			{content}
		</Link>
	);
}
