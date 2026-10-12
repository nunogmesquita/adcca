/**
 * Session-scoped store for the parent email-OTP verification token.
 *
 * The token is obtained after a parent confirms an emailed code and is required by the gated
 * self-service calls (renewal / add-activity / cancel / equipment orders). It is kept in
 * sessionStorage so it survives the navigation from the verification gate to the form within the
 * same tab, and is dropped once the server-issued lifetime has passed so an expired token is never
 * sent (the parent is asked to verify again instead of failing at submit).
 */
const STORAGE_KEY = "adcca.parentVerificationToken";

interface StoredToken {
	token: string;
	expiresAt: number;
}

export function setParentVerificationToken(token: string, expiresInMinutes: number): void {
	const stored: StoredToken = { token, expiresAt: Date.now() + expiresInMinutes * 60_000 };
	try {
		sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
	} catch {
		// sessionStorage may be unavailable (private mode); the token simply won't persist.
	}
}

export function getParentVerificationToken(): string | undefined {
	try {
		const raw = sessionStorage.getItem(STORAGE_KEY);
		if (!raw) return undefined;
		const stored = JSON.parse(raw) as Partial<StoredToken>;
		if (typeof stored.token !== "string" || typeof stored.expiresAt !== "number") {
			clearParentVerificationToken();
			return undefined;
		}
		if (Date.now() >= stored.expiresAt) {
			clearParentVerificationToken();
			return undefined;
		}
		return stored.token;
	} catch {
		return undefined;
	}
}

export function clearParentVerificationToken(): void {
	try {
		sessionStorage.removeItem(STORAGE_KEY);
	} catch {
		// no-op
	}
}
