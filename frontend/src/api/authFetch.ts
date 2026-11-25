import { t } from "@/i18n";
import { type LogoutReason, loginUrl } from "../auth/logoutReason";
import { SessionExpiredError } from "../auth/sessionExpired";
import { ApiError, networkFetch, throwIfNotOk } from "./http";

type GetToken = () => Promise<string | null>;

const COACH_PANEL_PATH = "/treinador";

let tokenProvider: GetToken | null = null;

export function setTokenProvider(provider: GetToken) {
	tokenProvider = provider;
}

let unauthorizedHandler: ((reason: LogoutReason) => void) | null = null;

/**
 * Called on a 401 before redirecting to /login. It must clear the local session: the login page
 * sends a signed-in user straight back to their panel, so a stale session would bounce between
 * /login and the panel forever (e.g. an account disabled or removed from its group).
 */
export function setUnauthorizedHandler(handler: (reason: LogoutReason) => void) {
	unauthorizedHandler = handler;
}

let liveTokenReader: (() => string | null) | null = null;

/** Reads the ID token stored for this browser right now, if one is valid without refreshing. */
export function setLiveTokenReader(reader: () => string | null) {
	liveTokenReader = reader;
}

function endExpiredSession(usedToken: string | null): never {
	// Tabs share one stored session. A tab left open on the panel answers its own expiry after the
	// user has already signed in again elsewhere: signing out here would wipe that new session and
	// send the other tab back to /login. Reload instead, so this tab picks the new session up.
	const live = liveTokenReader?.() ?? null;
	if (live && live !== usedToken) {
		window.location.reload();
		throw new ApiError(t("common.sessionExpired"), 401);
	}
	unauthorizedHandler?.("expirada");
	// Back to the same page once signed in again.
	window.location.href = loginUrl("expirada", window.location.pathname + window.location.search);
	throw new ApiError(t("common.sessionExpired"), 401);
}

export async function authFetch(url: string, options?: RequestInit): Promise<Response> {
	let token: string | null = null;
	try {
		token = tokenProvider ? await tokenProvider() : null;
	} catch (e) {
		// The session can no longer be refreshed: no point sending the request without a token.
		if (e instanceof SessionExpiredError) endExpiredSession(null);
		throw e;
	}
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		...(options?.headers as Record<string, string>),
	};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}
	// Tells the server which panel is asking: an admin who is also a coach is held to their own
	// teams in the coach panel, and sees everything in the admin one.
	if (window.location.pathname.startsWith(COACH_PANEL_PATH)) headers["X-Panel"] = "coach";
	const response = await networkFetch(url, { ...options, headers });
	if (response.status === 401) endExpiredSession(token);
	await throwIfNotOk(response);
	return response;
}
