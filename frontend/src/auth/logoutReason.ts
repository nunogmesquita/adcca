/** Why a session ended without the user asking; shown on the login page. Values are the URL form. */
export type LogoutReason = "inatividade" | "expirada";

export const LOGOUT_REASON_PARAM = "motivo";

/** Where to go back to after signing in again: the page the session ended on. */
export const RETURN_TO_PARAM = "voltar";

export function loginUrl(reason?: LogoutReason, returnTo?: string): string {
	const params = new URLSearchParams();
	if (reason) params.set(LOGOUT_REASON_PARAM, reason);
	const back = returnTo === undefined ? undefined : safeReturnPath(returnTo);
	if (back) params.set(RETURN_TO_PARAM, back);
	const query = params.toString();
	return query ? `/login?${query}` : "/login";
}

/**
 * [path] when it is one of this site's own panel pages, else null: a link someone crafted with
 * ?voltar=https://elsewhere must never send a signed-in admin off the site.
 */
export function safeReturnPath(path: string | null): string | null {
	if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
	return /^\/(admin|treinador)(\/|$|\?)/.test(path) ? path : null;
}

export function parseLogoutReason(value: string | null): LogoutReason | null {
	return value === "inatividade" || value === "expirada" ? value : null;
}
