import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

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
	/** Custom header background class for branded variant (default "bg-navy") */
	headerClassName?: string;
}

export function Dialog({
	open,
	onClose,
	title,
	description,
	children,
	maxWidth = "max-w-lg",
	variant = "default",
	headerClassName = "bg-navy",
}: Readonly<DialogProps>) {
	if (variant === "branded") {
		return (
			<DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
				<DialogPrimitive.Portal>
					<DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
					<DialogPrimitive.Content
						className={`fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-hidden border border-outline bg-surface p-0 shadow-xl ${maxWidth}`}
					>
						{/* Header */}
						<div
							className={`flex items-center justify-between border-b border-outline p-6 ${headerClassName}`}
						>
							<DialogPrimitive.Title className="font-display text-2xl uppercase text-white">
								{title}
							</DialogPrimitive.Title>
							<DialogPrimitive.Close className="flex h-10 w-10 cursor-pointer items-center justify-center text-white transition hover:text-secondary">
								<span className="material-symbols-outlined">close</span>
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

	return (
		<DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
				<DialogPrimitive.Content
					className={`fixed left-1/2 top-1/2 z-50 w-full -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-surface p-6 shadow-xl ${maxWidth}`}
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
}

export function DialogFooter({ children }: Readonly<DialogFooterProps>) {
	return <div className="mt-6 flex justify-end gap-2">{children}</div>;
}
