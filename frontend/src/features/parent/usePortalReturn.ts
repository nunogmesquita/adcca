import { useMemo } from "react";
import { useLocation } from "react-router";
import { PORTAL_ORIGIN_PARAM, PORTAL_ORIGIN_VALUE } from "./portalLinks";

/**
 * For the public renewal, add-activity and equipment pages: when the parent came from the portal
 * (?origem=portal), they finish back in it, and an ended session sends them to the portal's code
 * screen rather than the public search.
 */
export function usePortalReturn() {
	const { search } = useLocation();
	const fromPortal = new URLSearchParams(search).get(PORTAL_ORIGIN_PARAM) === PORTAL_ORIGIN_VALUE;
	return useMemo(
		() => ({
			fromPortal,
			/** Where to go once done: the portal, or [fallback] for public visitors. */
			done: (fallback: string) => (fromPortal ? "/encarregado" : fallback),
			/** Where to verify again without a token. */
			verify: (fallback: string) => (fromPortal ? "/login?perfil=encarregado" : fallback),
		}),
		[fromPortal],
	);
}
