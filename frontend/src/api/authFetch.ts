const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

type GetToken = () => Promise<string | null>;

let tokenProvider: GetToken | null = null;

export function setTokenProvider(provider: GetToken) {
	tokenProvider = provider;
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
		window.location.href = "/login";
		throw new Error("Sessão expirada");
	}
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Request failed: ${response.status}`);
	}
	return response;
}

export { API_BASE_URL };
