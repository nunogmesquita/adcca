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
	/** An unseen copy of the full actions, measured while they are folded. */
	measureRef: RefObject<HTMLElement | null>;
}

/**
 * Whether a row of actions fits on one line beside the rest of its row, so a page can fold them
 * into one menu instead of letting them wrap. Watches the row and the full actions, so it follows
 * window resizes and buttons that come and go (say, once a list loads). Without layout (tests) it
 * says they fit.
 */
export function useActionsFit({
	enabled,
	containerRef,
	besideWidth,
	actionsRef,
	measureRef,
}: ActionsFitOptions): boolean {
	const [fits, setFits] = useState(true);
	const besideRef = useRef(besideWidth);
	besideRef.current = besideWidth;
	useLayoutEffect(() => {
		const container = containerRef.current;
		const actions = fits ? actionsRef.current : measureRef.current;
		if (!enabled || !container || !actions) return;
		const check = () => {
			const available = container.clientWidth;
			setFits(available === 0 || besideRef.current() + actions.scrollWidth <= available);
		};
		check();
		const observer = new ResizeObserver(check);
		observer.observe(container);
		observer.observe(actions);
		return () => observer.disconnect();
	}, [enabled, fits, containerRef, actionsRef, measureRef]);
	return fits;
}
