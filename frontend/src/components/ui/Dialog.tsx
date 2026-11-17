import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

type DialogVariant = "default" | "branded";

interface DialogProps {
	open: boolean;
	onClose: () => void;
	title: string;
	description?: string;
	children: ReactNode;
	/** Max width class, default "max-w-lg" */
	maxWidth?: string;
	/** "default" has inline title; "branded" has a colored header bar with close button */
	variant?: DialogVariant;
	/** Custom header background class for branded variant (default "bg-navy-panel") */
	headerClassName?: string;
}

/**
 * Overlay and content share a layer, so DOM order decides: a dialog opened over another dims it.
 */
export function Dialog({
	open,
	onClose,
	title,
	description,
	children,
	maxWidth = "max-w-lg",
	variant = "default",
	headerClassName = "bg-navy-panel",
}: Readonly<DialogProps>) {
	if (variant === "branded") {
		return (
			<DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
				<DialogPrimitive.Portal>
					<DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
					<DialogPrimitive.Content
						className={`fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-outline bg-surface p-0 shadow-xl ${maxWidth}`}
					>
						{/* Header */}
						<div
							className={`flex items-center justify-between border-b border-outline p-6 ${headerClassName}`}
						>
							<DialogPrimitive.Title className="font-display text-2xl uppercase text-white">
								{title}
							</DialogPrimitive.Title>
							<DialogPrimitive.Close className="flex h-10 w-10 cursor-pointer items-center justify-center text-white transition hover:text-secondary">
								<Icon name="close" size={24} />
							</DialogPrimitive.Close>
						</div>
						{description && (
							<DialogPrimitive.Description className="sr-only">
								{description}
							</DialogPrimitive.Description>
						)}
						{/* Body */}
						{children}
					</DialogPrimitive.Content>
				</DialogPrimitive.Portal>
			</DialogPrimitive.Root>
		);
	}

	// Phones: a sheet from the bottom edge, within thumb reach. From sm: a centred dialog. Either
	// way it never grows past the screen; long content scrolls inside it.
	return (
		<DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
				<DialogPrimitive.Content
					className={`fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[calc(100dvh-4rem)] sm:w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6 ${maxWidth}`}
				>
					<DialogPrimitive.Title className="text-lg font-semibold text-on-surface">
						{title}
					</DialogPrimitive.Title>
					{description && (
						<DialogPrimitive.Description className="mt-1 text-sm text-text-light">
							{description}
						</DialogPrimitive.Description>
					)}
					<div className="mt-4">{children}</div>
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
}

interface DialogFooterProps {
	children: ReactNode;
	/** Two choices of equal weight: the buttons share the row in equal halves, and the same height. */
	equal?: boolean;
}

/** Dialog buttons: right-aligned in a row, stacked full width on phones with the main action on top. */
export function DialogFooter({ children, equal = false }: Readonly<DialogFooterProps>) {
	const row = equal ? "sm:grid sm:grid-cols-2" : "sm:flex-row sm:justify-end sm:*:w-auto";
	return <div className={`mt-6 flex flex-col-reverse gap-2 *:w-full ${row}`}>{children}</div>;
}
