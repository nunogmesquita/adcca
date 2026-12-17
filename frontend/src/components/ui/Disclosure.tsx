import { type ReactNode, useId, useState } from "react";
import { ICONS, Icon } from "./Icon";

interface DisclosureProps {
	/** The row: what stays visible. The whole row is the button that opens the panel. */
	readonly summary: ReactNode;
	/**
	 * Controls of their own shown in the row before the chevron, e.g. a photo that opens full
	 * size. They sit outside the row's button, so pressing them does not open the panel.
	 */
	readonly aside?: ReactNode;
	/**
	 * "start" pins the row's text, aside and chevron to the top, so rows set side by side in a
	 * grid line up whatever their length. Default: centred.
	 */
	readonly align?: "center" | "start";
	/** Accessible name for the button when `summary` alone is not a good one. */
	readonly label?: string;
	readonly children: ReactNode;
	readonly className?: string;
}

/** A row that opens in place. The summary is the only control; the panel hangs under it. */
export function Disclosure({
	summary,
	aside,
	align = "center",
	label,
	children,
	className = "",
}: Readonly<DisclosureProps>) {
	const [open, setOpen] = useState(false);
	const panelId = useId();

	return (
		<div className={`border-b border-outline-variant ${className}`.trim()}>
			{/* The button's ::after covers the whole row, chevron included; `aside` sits above it. */}
			<div className={`relative flex gap-4 ${align === "start" ? "items-start" : "items-center"}`}>
				<button
					type="button"
					aria-expanded={open}
					aria-controls={panelId}
					aria-label={label}
					onClick={() => setOpen((value) => !value)}
					className="min-h-11 min-w-0 flex-1 cursor-pointer py-4 text-start after:absolute after:inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy-ink"
				>
					{summary}
				</button>
				{aside && (
					<div className={`relative z-10 shrink-0 ${align === "start" ? "mt-3" : ""}`}>{aside}</div>
				)}
				<Icon
					name={ICONS.expand}
					size={24}
					className={`pointer-events-none text-text-muted ${align === "start" ? "mt-4" : ""} transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
				/>
			</div>
			<div id={panelId} hidden={!open} className="pb-6">
				{children}
			</div>
		</div>
	);
}
