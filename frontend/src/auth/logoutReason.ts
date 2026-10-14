/** Why a session ended without the user asking; shown on the login page. Values are the URL form. */
export type LogoutReason = "inatividade" | "expirada";

export const LOGOUT_REASON_PARAM = "motivo";

export function loginUrl(reason?: LogoutReason): string {
	return reason ? `/login?${LOGOUT_REASON_PARAM}=${reason}` : "/login";
}

export function parseLogoutReason(value: string | null): LogoutReason | null {
	return value === "inatividade" || value === "expirada" ? value : null;
}
