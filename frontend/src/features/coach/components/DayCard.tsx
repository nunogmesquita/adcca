import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon } from "@/components/ui";
import { lisbonParts } from "../calendar/calendarDates";

interface DayCardProps {
	/** Unique on the page: the title's id, which names the card. */
	readonly id: string;
	/** The day, such as "quinta-feira, 24 de dezembro". */
	readonly title: string;
	/** The day's rows, each an `li`. */
	readonly children: ReactNode;
}

/** One day of a list of sessions: its name on a grey strip, and a row per session under it. */
export function DayCard({ id, title, children }: DayCardProps) {
	return (
		<section
			aria-labelledby={id}
			className="overflow-hidden rounded-xl border border-border bg-surface"
		>
			<h3
				id={id}
				className="border-b border-border bg-surface-dim px-3 py-2 text-sm font-semibold text-on-surface first-letter:uppercase"
			>
				{title}
			</h3>
			<ul className="divide-y divide-border">{children}</ul>
		</section>
	);
}

interface SessionLinkProps {
	readonly to: string;
	/** Kept in the history entry, for the page it opens to know where it came from. */
	readonly state?: unknown;
	readonly startsAt: string;
	readonly endsAt: string;
	readonly title: string;
	/** What the second line says; empty parts are left out. */
	readonly detail: readonly (string | null | undefined)[];
	readonly badge: ReactNode;
}

/** A session as one big link: when, whose, and a badge that says what is missing. */
export function SessionLink({
	to,
	state,
	startsAt,
	endsAt,
	title,
	detail,
	badge,
}: SessionLinkProps) {
	return (
		<Link
			to={to}
			state={state}
			className="flex min-h-16 items-center gap-3 p-3 transition hover:bg-surface-dim focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
		>
			<span className="w-14 shrink-0 text-center font-display text-lg leading-tight text-primary">
				{lisbonParts(startsAt).time}
				<span className="block text-xs text-text-light">{lisbonParts(endsAt).time}</span>
			</span>
			<span className="min-w-0 flex-1">
				<span className="block truncate text-sm font-semibold text-on-surface">{title}</span>
				<span className="block truncate text-xs text-text-light">
					{detail.filter(Boolean).join(" · ")}
				</span>
			</span>
			{badge}
			<Icon name="chevron_right" className="text-text-light" />
		</Link>
	);
}
