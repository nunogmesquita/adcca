/**
 * Session-scoped store for the parent email-OTP verification token.
 *
 * The token is obtained after a parent confirms an emailed code and is required by the gated
 * self-service calls (renewal / add-activity / cancel). It is kept in sessionStorage so it survives
 * the navigation from the verification gate to the enrollment form within the same tab/session,
 * and is cleared on logout-equivalent actions or when it expires.
 */
const STORAGE_KEY = "adcca.parentVerificationToken";

export function setParentVerificationToken(token: string): void {
	try {
		sessionStorage.setItem(STORAGE_KEY, token);
	} catch {
		// sessionStorage may be unavailable (private mode); the token simply won't persist.
	}
}

export function getParentVerificationToken(): string | undefined {
	try {
		return sessionStorage.getItem(STORAGE_KEY) ?? undefined;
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
