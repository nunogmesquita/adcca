import { useEffect } from "react";
import { useNavigate } from "react-router";
import { isNotAParentError, isPortalSessionError } from "@/api/parentPortal";
import { clearParentVerificationToken } from "@/api/parentVerification";
import { useAsync } from "@/hooks/useAsync";

/** Where the portal sends a parent whose session ended: the code screen, with a note. */
export const PORTAL_LOGIN_ENDED = "/login?perfil=encarregado&sessao=terminou";

/** Where it sends a parent whose verified email has no enrolments: the code screen, saying so. */
export const PORTAL_LOGIN_NO_FAMILY = "/login?perfil=encarregado&sessao=sem-inscricoes";

/** The code screen for whatever ended the session. */
export function portalLoginFor(error: unknown): string {
	return isNotAParentError(error) ? PORTAL_LOGIN_NO_FAMILY : PORTAL_LOGIN_ENDED;
}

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
		navigate(portalLoginFor(state.error), { replace: true });
	}, [ended, navigate, state.error]);

	return state;
}
