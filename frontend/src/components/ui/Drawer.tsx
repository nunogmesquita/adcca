import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

interface DrawerProps {
	readonly open: boolean;
	readonly onClose: () => void;
	readonly title: string;
	/** The close button's accessible name. */
	readonly closeLabel: string;
	/** A line under the content, e.g. where the data came from. */
	readonly footer?: ReactNode;
	readonly children: ReactNode;
}

/**
 * A panel that slides in from the right edge over the page: a dialog, so focus stays inside it
 * while it is open, Escape or the backdrop close it, and focus goes back where it was.
 */
export function Drawer({ open, onClose, title, closeLabel, footer, children }: DrawerProps) {
	return (
		<DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/50" />
				<DialogPrimitive.Content
					aria-describedby={undefined}
					className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col bg-surface shadow-2xl"
				>
					<div className="flex items-center gap-3 border-b border-outline-variant px-5 py-3">
						<DialogPrimitive.Title className="flex-1 text-xl font-bold text-navy-ink">
							{title}
						</DialogPrimitive.Title>
						<DialogPrimitive.Close
							aria-label={closeLabel}
							className="inline-flex size-12 items-center justify-center rounded-lg bg-surface-container"
						>
							<Icon name="close" size={20} />
						</DialogPrimitive.Close>
					</div>
					<div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">{children}</div>
					{footer ? (
						<div className="border-t border-outline-variant px-5 py-3 text-sm text-on-surface-variant">
							{footer}
						</div>
					) : null}
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
}
