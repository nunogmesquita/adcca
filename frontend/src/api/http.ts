import { t } from "@/i18n";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

/** A failed API call. The message is meant for the user (Portuguese). */
export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
	) {
		super(message);
		this.name = "ApiError";
	}
}

/**
 * Throws an ApiError for a non-2xx response. The message is the server's ProblemDetail `detail`
 * (the backend writes those in Portuguese), or [fallback] when there is none.
 */
export async function throwIfNotOk(
	response: Response,
	fallback = t("common.requestError"),
): Promise<void> {
	if (response.ok) return;
	const body: unknown = await response.json().catch(() => null);
	const detail =
		body &&
		typeof body === "object" &&
		"detail" in body &&
		typeof body.detail === "string" &&
		body.detail
			? body.detail
			: null;
	throw new ApiError(detail ?? fallback, response.status);
}

/** fetch for the public API: JSON requests, and an ApiError (see throwIfNotOk) on failure. */
export async function publicFetch(
	url: string,
	init?: RequestInit,
	fallback?: string,
): Promise<Response> {
	const response = await fetch(url, {
		...init,
		headers: { "Content-Type": "application/json", ...(init?.headers as Record<string, string>) },
	});
	await throwIfNotOk(response, fallback);
	return response;
}
