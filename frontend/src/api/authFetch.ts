const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

type GetToken = () => Promise<string | null>;

let tokenProvider: GetToken | null = null;

export function setTokenProvider(provider: GetToken) {
	tokenProvider = provider;
}

let unauthorizedHandler: (() => void) | null = null;

/**
 * Called on a 401 before redirecting to /login. It must clear the local session: the login page
 * sends a signed-in user straight back to their panel, so a stale session would bounce between
 * /login and the panel forever (e.g. an account disabled or removed from its group).
 */
export function setUnauthorizedHandler(handler: () => void) {
	unauthorizedHandler = handler;
}

export async function authFetch(url: string, options?: RequestInit): Promise<Response> {
	const token = tokenProvider ? await tokenProvider() : null;
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		...(options?.headers as Record<string, string>),
	};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}
	const response = await fetch(url, { ...options, headers });
	if (response.status === 401) {
		unauthorizedHandler?.();
		window.location.href = "/login";
		throw new Error("Session expired");
	}
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Request failed: ${response.status}`);
	}
	return response;
}

export { API_BASE_URL };
