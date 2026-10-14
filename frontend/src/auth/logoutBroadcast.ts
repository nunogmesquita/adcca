import { type LogoutReason, parseLogoutReason } from "./logoutReason";

/**
 * Written on every sign-out so the other tabs sign out too (they get a `storage` event; the tab
 * that wrote it does not). The timestamp makes each write a change, so the event always fires.
 */
export const LOGOUT_BROADCAST_KEY = "adcca.session.logout";

export function broadcastLogout(reason: LogoutReason | undefined): void {
	try {
		localStorage.setItem(
			LOGOUT_BROADCAST_KEY,
			JSON.stringify({ reason: reason ?? null, at: Date.now() }),
		);
	} catch {
		// Storage unavailable: other tabs notice on their next API call (their tokens are gone too).
	}
}

/** The reason carried by a sign-out broadcast from another tab, or null if the event is not one. */
export function readLogoutBroadcast(e: StorageEvent): { reason: LogoutReason | null } | null {
	if (e.key !== LOGOUT_BROADCAST_KEY || !e.newValue) return null;
	try {
		const { reason } = JSON.parse(e.newValue) as { reason?: string | null };
		return { reason: parseLogoutReason(reason ?? null) };
	} catch {
		return { reason: null };
	}
}
