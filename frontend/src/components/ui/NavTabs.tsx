import { type ReactNode, useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";

export interface NavTab {
	/** Route of the section, relative or absolute. */
	readonly to: string;
	readonly label: ReactNode;
	/** Only active on this exact route, not its children. */
	readonly end?: boolean;
}

interface NavTabsProps {
	/** What the row of sections is, for screen readers ("Secções da equipa"). */
	readonly label: string;
	readonly tabs: readonly NavTab[];
	/**
	 * underline: the sections of a page, in one scrolling row under its header.
	 * segmented: a few views of the same thing (week, month, season), as joined buttons.
	 */
	readonly variant?: "underline" | "segmented";
	readonly className?: string;
	/** Switching sections replaces the page in the history, so Voltar skips them. */
	readonly replace?: boolean;
}

const UNDERLINE =
	"inline-flex min-h-11 shrink-0 items-center border-b-[3px] px-4 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary";
const SEGMENT =
	"inline-flex min-h-11 items-center px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary";

/**
 * Sections of a page as links, the same in every portal. On a phone the underline row scrolls
 * sideways: the open section is brought into view, and a fade on the right says more sit there.
 */
export function NavTabs({
	label,
	tabs,
	variant = "underline",
	className = "",
	replace,
}: NavTabsProps) {
	const ref = useRef<HTMLElement>(null);
	const { pathname } = useLocation();
	const [moreRight, setMoreRight] = useState(false);

	const measure = () => {
		const nav = ref.current;
		if (nav) setMoreRight(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1);
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: re-run when the open section changes
	useEffect(() => {
		if (variant !== "underline") return;
		const active = ref.current?.querySelector<HTMLElement>('[aria-current="page"]');
		active?.scrollIntoView?.({ inline: "center", block: "nearest" });
		measure();
	}, [pathname, variant]);

	if (variant === "segmented") {
		return (
			<nav aria-label={label} className={`inline-flex border border-outline ${className}`.trim()}>
				{tabs.map((tab) => (
					<NavLink
						key={tab.to}
						to={tab.to}
						end={tab.end}
						replace={replace}
						className={({ isActive }) =>
							`${SEGMENT} ${isActive ? "bg-navy-fill text-on-navy-fill" : "bg-surface text-on-surface hover:bg-surface-dim"}`
						}
					>
						{tab.label}
					</NavLink>
				))}
			</nav>
		);
	}

	return (
		<div className={`relative ${className}`.trim()}>
			<nav
				ref={ref}
				aria-label={label}
				onScroll={measure}
				className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-border"
			>
				{tabs.map((tab) => (
					<NavLink
						key={tab.to}
						to={tab.to}
						end={tab.end}
						replace={replace}
						className={({ isActive }) =>
							`${UNDERLINE} ${isActive ? "border-primary font-semibold text-navy-ink" : "border-transparent text-text-muted hover:text-navy-ink"}`
						}
					>
						{tab.label}
					</NavLink>
				))}
			</nav>
			{moreRight && (
				<span
					aria-hidden="true"
					className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-surface-dim to-transparent"
				/>
			)}
		</div>
	);
}
