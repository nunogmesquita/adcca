import type { ReactNode } from "react";

type AlertTone = "danger" | "warning" | "success" | "info";

interface AlertProps {
	/** Colour and meaning. Only danger is announced to screen readers right away. */
	tone?: AlertTone;
	children: ReactNode;
	className?: string;
	/** Extra content on the right, such as a retry button. */
	action?: ReactNode;
}

const toneClasses: Record<AlertTone, string> = {
	danger: "border-status-danger-text/30 bg-status-danger-bg text-status-danger-text",
	warning: "border-status-warning-text/30 bg-status-warning-bg text-status-warning-text",
	success: "border-status-success-text/30 bg-status-success-bg text-status-success-text",
	info: "border-status-info-text/30 bg-status-info-bg text-status-info-text",
};

/**
 * A message box coloured from the status tokens, so it reads correctly in light and dark mode.
 * Use it instead of hand-written red or amber boxes.
 */
export function Alert({ tone = "danger", children, className = "", action }: Readonly<AlertProps>) {
	return (
		<div
			role={tone === "danger" ? "alert" : "status"}
			className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${toneClasses[tone]} ${className}`}
		>
			<div className="min-w-0">{children}</div>
			{action && <div className="shrink-0">{action}</div>}
		</div>
	);
}
