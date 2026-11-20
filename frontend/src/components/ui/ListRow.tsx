import type { ReactNode } from "react";
import { Link } from "react-router";

interface RowListProps {
	/** card: its own bordered box (a page section); plain: rows inside a Panel or DetailSection. */
	readonly variant?: "card" | "plain";
	readonly className?: string;
	readonly children: ReactNode;
}

/** A list of ListRows split by thin lines, the same in every portal. */
export function RowList({ variant = "card", className = "", children }: RowListProps) {
	const frame =
		variant === "card"
			? "rounded-xl border border-border bg-surface [&>li]:px-4 [&>li]:py-3"
			: "[&>li]:py-2.5";
	return <ul className={`divide-y divide-border ${frame} ${className}`.trim()}>{children}</ul>;
}

interface ListRowProps {
	readonly title: ReactNode;
	/** The line under the title: dates, who it is for. */
	readonly subtitle?: ReactNode;
	/** Opens the row's own page; the title and subtitle become the link. */
	readonly to?: string;
	/** Right-hand side, stacked: a status badge, an amount. */
	readonly end?: ReactNode;
	/** A button after everything else, e.g. download the receipt. */
	readonly action?: ReactNode;
}

/**
 * One item of a list (an invoice, an order, a booking): title and subtitle on the left, its
 * status and amount on the right. On a phone the right side stays beside the text and the title
 * wraps, so nothing is cut off.
 */
export function ListRow({ title, subtitle, to, end, action }: ListRowProps) {
	const text = (
		<>
			<span className="block text-sm font-medium text-on-surface">{title}</span>
			{subtitle && <span className="block text-xs text-text-light">{subtitle}</span>}
		</>
	);
	return (
		<li className="flex items-center gap-3">
			{to ? (
				<Link
					to={to}
					className="min-w-0 flex-1 rounded hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				>
					{text}
				</Link>
			) : (
				<span className="min-w-0 flex-1">{text}</span>
			)}
			{end && <span className="flex shrink-0 flex-col items-end gap-1">{end}</span>}
			{action}
		</li>
	);
}
