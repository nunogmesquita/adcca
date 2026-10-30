import { useCallback, useSyncExternalStore } from "react";

/** Phones: below Tailwind's `md` breakpoint. */
export const PHONE_QUERY = "(max-width: 767px)";

/** Screens with no hover: phones and tablets, where a tooltip can never be reached. */
export const TOUCH_QUERY = "(hover: none)";

function supported(): boolean {
	return typeof window !== "undefined" && typeof window.matchMedia === "function";
}

/**
 * True while the media query matches; follows changes live (rotation, window resize).
 * Without `matchMedia` (server, jsdom) nothing matches, so callers get their wide-screen layout.
 */
export function useMediaQuery(query: string): boolean {
	const subscribe = useCallback(
		(onChange: () => void) => {
			if (!supported()) return () => {};
			const mql = window.matchMedia(query);
			mql.addEventListener("change", onChange);
			return () => mql.removeEventListener("change", onChange);
		},
		[query],
	);
	const getSnapshot = () => supported() && window.matchMedia(query).matches;
	return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

/** True on phone-width screens, where tables turn into stacked cards. */
export function useIsPhone(): boolean {
	return useMediaQuery(PHONE_QUERY);
}
