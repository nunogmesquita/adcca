import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

interface DialogProps {
	open: boolean;
	onClose: () => void;
	title: string;
	description?: string;
	children: ReactNode;
	/** Max width class, default "max-w-lg" */
	maxWidth?: string;
}

export function Dialog({
	open,
	onClose,
	title,
	description,
	children,
	maxWidth = "max-w-lg",
}: Readonly<DialogProps>) {
	return (
		<DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
				<DialogPrimitive.Content
					className={`fixed left-1/2 top-1/2 z-50 w-full -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-xl ${maxWidth}`}
				>
					<DialogPrimitive.Title className="text-lg font-semibold text-gray-800">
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
