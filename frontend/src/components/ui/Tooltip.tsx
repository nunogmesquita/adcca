import { type ReactNode, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface TooltipProps {
	/** The short text shown on hover or keyboard focus. */
	readonly text: string;
	readonly children: ReactNode;
	readonly className?: string;
}

const EDGE = 8;
const GAP = 6;

interface Position {
	readonly left: number;
	readonly top: number;
	readonly below: boolean;
}

/**
 * A short label over its children on hover or focus. It is drawn on the page itself, not inside the
 * element, so a table cell or scrolling area around it never clips it, and it stays in the window.
 */
export function Tooltip({ text, children, className = "" }: Readonly<TooltipProps>) {
	const id = useId();
	const anchor = useRef<HTMLSpanElement>(null);
	const [position, setPosition] = useState<Position | null>(null);

	function show() {
		const box = anchor.current?.getBoundingClientRect();
		if (!box) return;
		const below = box.top < 40;
		setPosition({
			left: Math.min(Math.max(box.left + box.width / 2, EDGE), window.innerWidth - EDGE),
			top: below ? box.bottom + GAP : box.top - GAP,
			below,
		});
	}

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: hover and focus only show the tooltip text; the focusable child is the control, and aria-describedby links the two.
		<span
			ref={anchor}
			className={className}
			aria-describedby={position ? id : undefined}
			onMouseEnter={show}
			onMouseLeave={() => setPosition(null)}
			onFocus={show}
			onBlur={() => setPosition(null)}
		>
			{children}
			{position &&
				createPortal(
					<span
						id={id}
						role="tooltip"
						style={{ left: position.left, top: position.top }}
						className={`pointer-events-none fixed z-[1000] max-w-[calc(100vw-16px)] -translate-x-1/2 rounded bg-navy-panel px-2 py-1 text-xs font-normal text-white shadow ${position.below ? "" : "-translate-y-full"}`}
					>
						{text}
					</span>,
					document.body,
				)}
		</span>
	);
}
