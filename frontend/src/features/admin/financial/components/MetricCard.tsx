const TONES = {
	red: "text-primary",
	green: "text-status-success-text",
	yellow: "text-status-warning-text",
	none: "text-on-surface",
} as const;

interface MetricCardProps {
	readonly label: string;
	readonly value: string;
	/** Bad, good or in between; left out, the figure is just a figure. */
	readonly accent?: "red" | "green" | "yellow";
}

/** One figure of the finance pages, with what it is above it. */
export function MetricCard({ label, value, accent }: MetricCardProps) {
	return (
		<div className="rounded-lg border border-border bg-surface p-4">
			<p className="text-xs font-medium text-text-light">{label}</p>
			<p className={`mt-1 text-lg font-semibold ${TONES[accent ?? "none"]}`}>{value}</p>
		</div>
	);
}
