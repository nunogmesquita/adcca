type MeterTone = "primary" | "success" | "warning";

interface MeterProps {
	/** Share filled, 0 to 1. Values outside are clamped. */
	value: number;
	/** What the meter measures, for screen readers. */
	label: string;
	tone?: MeterTone;
	className?: string;
}

const TONES: Record<MeterTone, string> = {
	primary: "bg-primary",
	success: "bg-status-success-text",
	warning: "bg-status-warning-text",
};

/** A thin horizontal bar for a share of a whole: places taken, invoices paid. */
export function Meter({ value, label, tone = "primary", className = "" }: Readonly<MeterProps>) {
	const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
	// A native meter for assistive tech; the styled bar beside it is what people see.
	return (
		<div className={className}>
			<meter className="sr-only" aria-label={label} min={0} max={100} value={percent}>
				{percent}%
			</meter>
			<div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-surface-container">
				<div className={`h-full rounded-full ${TONES[tone]}`} style={{ width: `${percent}%` }} />
			</div>
		</div>
	);
}
