import { type ReactNode, useId, useState } from "react";
import { ICONS, Icon } from "./Icon";

interface DisclosureProps {
	/** The row: what stays visible. The whole row is the button that opens the panel. */
	readonly summary: ReactNode;
	/** Accessible name for the button when `summary` alone is not a good one. */
	readonly label?: string;
	readonly children: ReactNode;
	readonly className?: string;
}

/** A row that opens in place. The summary is the only control; the panel hangs under it. */
export function Disclosure({
	summary,
	label,
	children,
	className = "",
}: Readonly<DisclosureProps>) {
	const [open, setOpen] = useState(false);
	const panelId = useId();

	return (
		<div className={`border-b border-outline-variant ${className}`.trim()}>
			<button
				type="button"
				aria-expanded={open}
				aria-controls={panelId}
				aria-label={label}
				onClick={() => setOpen((value) => !value)}
				className="flex min-h-11 w-full cursor-pointer items-center gap-4 py-4 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy-ink"
			>
				<span className="min-w-0 flex-1">{summary}</span>
				<Icon
					name={ICONS.expand}
					size={24}
					className={`text-text-muted transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
				/>
			</button>
			<div id={panelId} hidden={!open} className="pb-6">
				{children}
			</div>
		</div>
	);
}
