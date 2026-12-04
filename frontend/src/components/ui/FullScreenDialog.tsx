import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { HTMLAttributes, ReactNode, Ref } from "react";

interface FullScreenDialogProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
	/** Read by screen readers; the screen shows its own heading. */
	readonly title: string;
	/** Escape: the caller decides, e.g. close an inner panel first. */
	readonly onEscape: () => void;
	readonly ref?: Ref<HTMLDivElement>;
	readonly children: ReactNode;
}

/**
 * A screen that covers the whole app, such as a presentation: a modal dialog, so Tab stays inside
 * it and focus goes back where it was when it closes. Mount it to open it.
 */
export function FullScreenDialog({
	title,
	onEscape,
	ref,
	children,
	...rest
}: FullScreenDialogProps) {
	return (
		<DialogPrimitive.Root open>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Content
					ref={ref}
					aria-describedby={undefined}
					onEscapeKeyDown={(e) => {
						e.preventDefault();
						onEscape();
					}}
					{...rest}
				>
					{/* Names the dialog without adding a second heading next to the screen's own. */}
					<DialogPrimitive.Title asChild>
						<span className="sr-only">{title}</span>
					</DialogPrimitive.Title>
					{children}
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
}
