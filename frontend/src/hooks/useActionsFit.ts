import { type RefObject, useLayoutEffect, useRef, useState } from "react";

interface ActionsFitOptions {
	/** Off: always "fits", and nothing is measured. */
	enabled: boolean;
	/** The row the actions share. */
	containerRef: RefObject<HTMLElement | null>;
	/** Width the rest of the row needs beside the actions, gap included. */
	besideWidth: () => number;
	/** The full actions as shown, measured while they fit. */
	actionsRef: RefObject<HTMLElement | null>;
	/** A part of [besideWidth] that changes size by itself, such as a button that shows a status. */
	besideRef?: RefObject<HTMLElement | null>;
	/** What the actions read or how many they are: when it changes, they are measured again. */
	signature?: string;
}

/**
 * Whether a row of actions fits on one line beside the rest of its row, so a page can fold them
 * into one menu instead of letting them wrap. While they are shown it watches the row and the
 * actions, so it follows window resizes and buttons that come and go (say, once a list loads).
 * Once folded, the full actions are not on the page at all: it keeps their last width and unfolds
 * when the row has room for it again, or when they change ([signature]) to ones that fit. Without
 * layout (tests) it says they fit.
 */
export function useActionsFit({
	enabled,
	containerRef,
	besideWidth,
	actionsRef,
	besideRef,
	signature = "",
}: ActionsFitOptions): boolean {
	// The actions found too wide. Others come back to be measured, before the browser paints.
	const [tooWide, setTooWide] = useState<string | null>(null);
	const fits = tooWide !== signature;
	const measureBeside = useRef(besideWidth);
	measureBeside.current = besideWidth;
	const fullWidth = useRef(0);
	useLayoutEffect(() => {
		const container = containerRef.current;
		const actions = fits ? actionsRef.current : null;
		if (!enabled || !container || (fits && !actions)) return;
		const check = () => {
			const available = container.clientWidth;
			if (actions) fullWidth.current = actions.scrollWidth;
			const hasRoom = available === 0 || measureBeside.current() + fullWidth.current <= available;
			setTooWide(hasRoom ? null : signature);
		};
		check();
		const observer = new ResizeObserver(check);
		observer.observe(container);
		if (actions) observer.observe(actions);
		if (besideRef?.current) observer.observe(besideRef.current);
		return () => observer.disconnect();
	}, [enabled, fits, signature, containerRef, actionsRef, besideRef]);
	return fits;
}
