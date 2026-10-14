import { t } from "@/i18n";
import { type LogoutReason, loginUrl } from "../auth/logoutReason";
import { SessionExpiredError } from "../auth/sessionExpired";
import { ApiError, throwIfNotOk } from "./http";

type GetToken = () => Promise<string | null>;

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

function endExpiredSession(): never {
	unauthorizedHandler?.("expirada");
	window.location.href = loginUrl("expirada");
	throw new ApiError(t("common.sessionExpired"), 401);
}

export async function authFetch(url: string, options?: RequestInit): Promise<Response> {
	let token: string | null = null;
	try {
		token = tokenProvider ? await tokenProvider() : null;
	} catch (e) {
		// The session can no longer be refreshed: no point sending the request without a token.
		if (e instanceof SessionExpiredError) endExpiredSession();
		throw e;
	}
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		...(options?.headers as Record<string, string>),
	};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}
	const response = await fetch(url, { ...options, headers });
	if (response.status === 401) endExpiredSession();
	await throwIfNotOk(response);
	return response;
}
