import type { ReactNode } from "react";
import { Link } from "react-router";

interface StatCardProps {
	label: string;
	value: string;
	subtitle?: string;
	/** Where the card leads, for example the list the number counts. */
	to: string;
	/** "warning" draws attention to a number that needs action. */
	variant?: "default" | "warning";
	/** Extra context under the number, such as a meter. */
	footer?: ReactNode;
}

const VARIANTS = {
	default: "border-border bg-surface",
	warning: "border-status-warning-text/30 bg-status-warning-bg",
} as const;

/** A headline number that links to the list behind it. */
export function StatCard({
	label,
	value,
	subtitle,
	to,
	variant = "default",
	footer,
}: Readonly<StatCardProps>) {
	return (
		<Link
			to={to}
			className={`block min-w-0 rounded-xl border p-4 transition sm:p-5 hover:border-primary/50 hover:shadow-sm ${VARIANTS[variant]}`}
		>
			<p className="text-sm font-medium text-text-light">{label}</p>
			<p className="mt-1 font-display text-2xl font-extrabold leading-none text-on-surface sm:text-4xl lg:text-3xl xl:text-5xl">
				{value}
			</p>
			{subtitle && <p className="mt-1 text-xs text-text-light">{subtitle}</p>}
			{footer && <div className="mt-2">{footer}</div>}
		</Link>
	);
}
