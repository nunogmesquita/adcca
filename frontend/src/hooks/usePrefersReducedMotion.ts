import { useMediaQuery } from "./useMediaQuery";

/** True when the visitor has asked their device for less motion; follows changes live. */
export function usePrefersReducedMotion(): boolean {
	return useMediaQuery("(prefers-reduced-motion: reduce)");
}
