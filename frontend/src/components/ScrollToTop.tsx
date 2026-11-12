import { useEffect } from "react";
import { useLocation } from "react-router";

/** Frames to wait for a lazy page to put the anchored element on screen before giving up. */
const MAX_FRAMES = 30;

/**
 * Starts each page at the top, or at the element a link's #anchor names: a router does not scroll to
 * an anchor itself, and the page may still be loading when the link is followed.
 */
export function ScrollToTop() {
	const { pathname, hash } = useLocation();

	// biome-ignore lint/correctness/useExhaustiveDependencies: pathname is a trigger: each page starts over
	useEffect(() => {
		const id = decodeURIComponent(hash.slice(1));
		if (!id) {
			window.scrollTo(0, 0);
			return;
		}
		let frame = 0;
		let frames = 0;
		const seek = () => {
			const target = document.getElementById(id);
			if (target) {
				target.scrollIntoView();
			} else if (++frames < MAX_FRAMES) {
				frame = requestAnimationFrame(seek);
			} else {
				window.scrollTo(0, 0);
			}
		};
		seek();
		return () => cancelAnimationFrame(frame);
	}, [pathname, hash]);

	return null;
}
