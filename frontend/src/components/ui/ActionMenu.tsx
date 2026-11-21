import { useId, useState } from "react";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";

export interface MenuAction {
	key: string;
	label: string;
	/** Material Symbols icon name. */
	icon?: string;
	onSelect: () => void;
	variant?: "default" | "danger";
	disabled?: boolean;
}

interface ActionMenuProps {
	/** Accessible name of the trigger, and the sheet's title on phones. */
	label: string;
	/** The items, or a function read on each render, for items owned by another component. */
	actions: MenuAction[] | (() => MenuAction[]);
	/** Trigger icon; defaults to a vertical ellipsis. */
	icon?: string;
	/** Shows the label next to the icon instead of only as its accessible name. */
	showLabel?: boolean;
	/** Trigger look: outlined on light surfaces, translucent white on the navy selection bar. */
	tone?: "default" | "inverse";
	/** Which edge of the trigger the popover lines up with. */
	align?: "left" | "right";
}

const TRIGGER_TONES = {
	default: "border border-border bg-surface text-on-surface hover:border-primary/50",
	inverse: "border border-white/30 text-white hover:bg-white/10 focus-visible:outline-white",
};

/**
 * A button that opens a short list of secondary actions: a popover under the button on wider
 * screens, a sheet from the bottom edge on phones, where a popover would be hard to reach.
 */
export function ActionMenu({
	label,
	actions: actionsProp,
	icon = "more_vert",
	showLabel = false,
	tone = "default",
	align = "right",
}: Readonly<ActionMenuProps>) {
	const [open, setOpen] = useState(false);
	const isPhone = useIsPhone();
	// The phone sheet is a Dialog, which already closes on Escape; the desktop dropdown needs it here.
	useEscapeKey(open && !isPhone, () => setOpen(false));
	const menuId = useId();
	const actions = typeof actionsProp === "function" ? actionsProp() : actionsProp;
	if (actions.length === 0) return null;

	function choose(action: MenuAction) {
		setOpen(false);
		action.onSelect();
	}

	const list = (
		<ul id={menuId} className={isPhone ? "-mx-2" : "min-w-52 py-1"}>
			{actions.map((action) => (
				<li key={action.key}>
					<button
						type="button"
						disabled={action.disabled}
						onClick={() => choose(action)}
						className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
							isPhone ? "min-h-12 text-base" : "min-h-9 text-sm"
						} ${
							action.variant === "danger"
								? "text-status-danger-text hover:bg-status-danger-bg"
								: "text-on-surface hover:bg-bg-light"
						}`}
					>
						{action.icon && <Icon name={action.icon} />}
						{action.label}
					</button>
				</li>
			))}
		</ul>
	);

	return (
		<div className="relative">
			<button
				type="button"
				onClick={() => setOpen((o) => !o)}
				aria-label={showLabel ? undefined : label}
				aria-expanded={open}
				aria-controls={open ? menuId : undefined}
				className={`flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:min-h-9 md:min-w-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 ${
					showLabel ? "px-3" : ""
				} ${TRIGGER_TONES[tone]}`}
			>
				<Icon name={icon} />
				{showLabel && label}
			</button>
			{isPhone ? (
				<Dialog open={open} onClose={() => setOpen(false)} title={label}>
					{list}
				</Dialog>
			) : (
				open && (
					<>
						<button
							type="button"
							className="fixed inset-0 z-20 cursor-default"
							onClick={() => setOpen(false)}
							aria-hidden="true"
							tabIndex={-1}
						/>
						<div
							className={`absolute top-full z-30 mt-1 rounded-lg border border-border bg-surface p-1 shadow-lg ${
								align === "right" ? "right-0" : "left-0"
							}`}
						>
							{list}
						</div>
					</>
				)
			)}
		</div>
	);
}
