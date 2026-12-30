import { t } from "@/i18n";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

/** [url] with the parameters that have a value; one that is missing, null or empty is left out. */
export function withQuery(
	url: string,
	params: Record<string, string | number | boolean | null | undefined>,
): string {
	const query = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value != null && value !== "") query.set(key, String(value));
	}
	// Not query.size: Safari has it only from version 17.
	const text = query.toString();
	return text ? `${url}?${text}` : url;
}

/**
 * A failed API call. The message is meant for the user (Portuguese). `code` is a stable reason the
 * server may add (for example NOT_A_COACH) for the UI to act on instead of parsing the message.
 */
export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly code?: string,
		/** Validation failures by field path (for example `athlete.birthDate`), when the server sent them. */
		readonly fieldErrors?: Record<string, string>,
		/** The server's general summary, for screens that list fieldErrors themselves. */
		readonly detail: string = message,
	) {
		super(message);
		this.name = "ApiError";
	}
}

/**
 * Throws an ApiError for a non-2xx response. The message is the server's ProblemDetail `detail`
 * (the backend writes those in Portuguese), or [fallback] when there is none. A validation failure
 * has a detail that only says the input was invalid, so its message is the reasons per field.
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
	const code =
		body && typeof body === "object" && "code" in body && typeof body.code === "string"
			? body.code
			: undefined;
	const summary = detail ?? fallback;
	const fieldErrors = parseFieldErrors(body);
	const reasons = fieldErrors ? [...new Set(Object.values(fieldErrors))].join(". ") : summary;
	throw new ApiError(reasons, response.status, code, fieldErrors, summary);
}

function parseFieldErrors(body: unknown): Record<string, string> | undefined {
	if (!body || typeof body !== "object" || !("errors" in body)) return undefined;
	const { errors } = body;
	if (!errors || typeof errors !== "object") return undefined;
	const entries = Object.entries(errors).filter(
		(entry): entry is [string, string] => typeof entry[1] === "string",
	);
	return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/**
 * The request never reached the server (no signal, server down, CORS refusal). A TypeError like the
 * browser's own, so offline handling keeps working, but with a message a parent can read.
 */
export class NetworkError extends TypeError {
	constructor(readonly original?: unknown) {
		super(t("common.networkError"));
		this.name = "NetworkError";
	}
}

/**
 * fetch, with the browser's English "Failed to fetch" / "Load failed" turned into [NetworkError].
 * A cancelled request (AbortError) is passed on untouched.
 */
export async function networkFetch(
	input: RequestInfo | URL,
	init?: RequestInit,
): Promise<Response> {
	try {
		return await fetch(input, init);
	} catch (err) {
		if (err instanceof TypeError) throw new NetworkError(err);
		throw err;
	}
}

/** How long a read waits before the connection counts as gone: a venue's weak signal can hang forever. */
export const CONNECTION_TIMEOUT_MS = 12_000;

/** Rejects when [work] takes longer than [ms], for code that can carry on without the answer. */
export function withinConnectionTime<T>(work: Promise<T>, ms = CONNECTION_TIMEOUT_MS): Promise<T> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new NetworkError()), ms);
		work.then(resolve, reject).finally(() => clearTimeout(timer));
	});
}

/** The server never answered, or is down, as opposed to answering that the request is wrong. */
export function isConnectionFailure(err: unknown): boolean {
	return err instanceof ApiError ? err.status >= 500 : true;
}

/** Sends the token a parent got by confirming the code sent to their email, when they have one. */
export function verifiedHeaders(token?: string): Record<string, string> {
	return token ? { "X-Parent-Verification": token } : {};
}

/** fetch for the public API: JSON requests, and an ApiError (see throwIfNotOk) on failure. */
export async function publicFetch(
	url: string,
	init?: RequestInit,
	fallback?: string,
): Promise<Response> {
	const response = await networkFetch(url, {
		...init,
		headers: { "Content-Type": "application/json", ...(init?.headers as Record<string, string>) },
	});
	await throwIfNotOk(response, fallback);
	return response;
}
