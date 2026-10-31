import type { AuthUser } from "./AuthContext";

/**
 * Who was signed in here last, for a reload with no network after the tokens expired: nothing can
 * refresh them then, but a coach in the middle of a game must not land on the login page.
 */
export const LAST_USER_KEY = "adcca.session.lastUser";

export function rememberUser(user: AuthUser): void {
	try {
		localStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
	} catch {
		// Storage unavailable: an offline reload goes to the login page, as a first visit would.
	}
}

export function readLastUser(): AuthUser | null {
	try {
		const saved = localStorage.getItem(LAST_USER_KEY);
		return saved ? (JSON.parse(saved) as AuthUser) : null;
	} catch {
		return null;
	}
}

export function forgetUser(): void {
	try {
		localStorage.removeItem(LAST_USER_KEY);
	} catch {
		// Storage unavailable: nothing was saved.
	}
}
