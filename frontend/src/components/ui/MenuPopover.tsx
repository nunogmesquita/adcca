import type { ReactNode } from "react";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { Dialog } from "./Dialog";

interface MenuPopoverProps {
	readonly open: boolean;
	readonly onClose: () => void;
	/** The sheet's title on phones. */
	readonly title: string;
	/** The edge of the button it lines up with. */
	readonly align?: "left" | "right";
	readonly children: ReactNode;
}

/**
 * What a menu button opens: a popover under the button on wider screens, a sheet from the bottom
 * edge on phones, where a popover would be hard to reach. Goes beside its button, in a `relative` box.
 */
export function MenuPopover({ open, onClose, title, align = "right", children }: MenuPopoverProps) {
	const isPhone = useIsPhone();
	// The phone sheet is a Dialog, which already closes on Escape; the popover needs it here.
	useEscapeKey(open && !isPhone, onClose);

	if (isPhone) {
		return (
			<Dialog open={open} onClose={onClose} title={title}>
				{children}
			</Dialog>
		);
	}
	if (!open) return null;
	return (
		<>
			<button
				type="button"
				className="fixed inset-0 z-20 cursor-default"
				onClick={onClose}
				aria-hidden="true"
				tabIndex={-1}
			/>
			<div
				className={`absolute top-full z-30 mt-1 rounded-lg border border-border bg-surface p-1 shadow-lg ${align === "right" ? "right-0" : "left-0"}`}
			>
				{children}
			</div>
		</>
	);
}
