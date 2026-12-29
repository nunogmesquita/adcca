import { useId, useState } from "react";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { ActionList, type MenuAction } from "./ActionList";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";

export type { MenuAction };

interface ActionMenuProps {
	/** Accessible name of the trigger, and the sheet's title on phones. */
	label: string;
	/** The items, or a function read on each render, for items owned by another component. */
	actions: MenuAction[] | (() => MenuAction[]);
	/** Trigger icon; defaults to a vertical ellipsis. */
	icon?: string;
	/** Trigger look: outlined on light surfaces, translucent white on the navy selection bar. */
	tone?: "default" | "inverse";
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
	tone = "default",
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
		<ActionList
			id={menuId}
			large={isPhone}
			className={isPhone ? "-mx-2" : "min-w-52 py-1"}
			actions={actions.map((action) => ({ ...action, onSelect: () => choose(action) }))}
		/>
	);

	return (
		<div className="relative">
			<button
				type="button"
				onClick={() => setOpen((o) => !o)}
				aria-label={label}
				aria-expanded={open}
				aria-controls={open ? menuId : undefined}
				className={`flex min-h-11 min-w-11 cursor-pointer items-center justify-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${TRIGGER_TONES[tone]}`}
			>
				<Icon name={icon} />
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
						<div className="absolute top-full right-0 z-30 mt-1 rounded-lg border border-border bg-surface p-1 shadow-lg">
							{list}
						</div>
					</>
				)
			)}
		</div>
	);
}
