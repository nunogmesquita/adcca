import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon } from "./Icon";

interface LinkCardProps {
	/** App route, or an external URL (opens in a new tab). */
	readonly to?: string;
	/** Use instead of `to` when the card is a choice within the page rather than a link. */
	readonly onClick?: () => void;
	readonly title: string;
	/** Material Symbols icon name. */
	readonly icon: string;
	readonly description?: ReactNode;
	/** What happens on click, e.g. "Encomendar". */
	readonly action: string;
}

/**
 * A whole card that is one link (or, with onClick, one button): icon, title, a line of context and
 * the action it leads to.
 */
export function LinkCard({ to, onClick, title, icon, description, action }: LinkCardProps) {
	const external = Boolean(to && /^https?:/.test(to));
	const classes =
		"group flex h-full gap-4 border border-outline bg-surface p-5 text-on-surface transition hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-6";
	const content = (
		<>
			<span
				className="flex h-12 w-12 shrink-0 items-center justify-center bg-primary/10 text-primary"
				aria-hidden="true"
			>
				<Icon name={icon} size={26} />
			</span>
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-headline-sm mt-0.5">{title}</span>
				{description && (
					<span className="text-body-sm mt-1 text-on-surface-variant">{description}</span>
				)}
				<span className="text-label mt-4 inline-flex items-center gap-1 text-primary">
					{action}
					<Icon
						name="arrow_forward"
						size={18}
						className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
					/>
				</span>
			</span>
		</>
	);

	if (!to) {
		return (
			<button
				type="button"
				onClick={onClick}
				className={`${classes} w-full cursor-pointer text-start`}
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
