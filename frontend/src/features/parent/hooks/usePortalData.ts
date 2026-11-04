import { useEffect } from "react";
import { useNavigate } from "react-router";
import { isPortalSessionError } from "@/api/parentPortal";
import { clearParentVerificationToken } from "@/api/parentVerification";
import { useAsync } from "@/hooks/useAsync";

/** Where the portal sends a parent whose session ended: the code screen, with a note. */
export const PORTAL_LOGIN_ENDED = "/login?perfil=encarregado&sessao=terminou";

/**
 * Loads portal data like useAsync; an ended session (expired token, or an email with no family)
 * drops the token and goes back to the code screen instead of showing an error.
 */
export function usePortalData<T>(load: () => Promise<T>, deps: readonly unknown[]) {
	const state = useAsync(load, deps);
	const navigate = useNavigate();
	const ended = state.status === "error" && isPortalSessionError(state.error);

	useEffect(() => {
		if (!ended) return;
		clearParentVerificationToken();
		navigate(PORTAL_LOGIN_ENDED, { replace: true });
	}, [ended, navigate]);

	return state;
}
