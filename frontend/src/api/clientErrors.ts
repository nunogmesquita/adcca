import { API_BASE_URL, publicFetch } from "./http";

export type ClientErrorSource = "boundary" | "window" | "promise";

export interface ClientErrorReport {
	message: string;
	stack?: string;
	/** The route (pathname only, ids replaced); the server strips it again. */
	path?: string;
	source: ClientErrorSource;
}

/**
 * Reports a browser crash to the backend, which logs it as a CLIENT_ERROR warning. `keepalive` lets
 * the request outlive a page that is already unloading.
 */
export async function sendClientError(report: ClientErrorReport): Promise<void> {
	await publicFetch(`${API_BASE_URL}/api/v1/client-errors`, {
		method: "POST",
		body: JSON.stringify(report),
		keepalive: true,
	});
}
