import {
	type ClientErrorReport,
	type ClientErrorSource,
	sendClientError,
} from "@/api/clientErrors";
import { ApiError } from "@/api/http";

const MAX_MESSAGE = 500;
const MAX_STACK = 4000;
/** A crashed page can throw in a loop; this keeps one visit from flooding the endpoint. */
const MAX_REPORTS_PER_PAGE_LOAD = 5;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/**
 * Errors that say nothing about the site: a dropped connection (and a report could not be sent
 * anyway), a request the page itself cancelled, ResizeObserver's harmless loop notice and the opaque
 * "Script error." the browser gives for other origins (extensions, injected scripts).
 */
const NOISE =
	/^(script error\.?|resizeobserver loop|failed to fetch|load failed|networkerror when attempting to fetch|the operation was aborted|sem ligação ao servidor)/i;

/** The current route without query string, hash or ids, so reports group by page and carry no identifiers. */
export function routeOf(pathname: string): string {
	return pathname.replace(UUID, ":id");
}

function messageOf(error: unknown): string {
	if (error instanceof Error) return error.message || error.name;
	if (typeof error === "string") return error;
	return "";
}

function isIgnorable(error: unknown, message: string): boolean {
	if (error instanceof ApiError) return true; // the backend already logged the failed request
	if (error instanceof DOMException && error.name === "AbortError") return true;
	return message === "" || NOISE.test(message);
}

export interface ClientErrorReporterOptions {
	send?: (report: ClientErrorReport) => Promise<void>;
	currentPath?: () => string;
	maxReports?: number;
}

export interface ClientErrorReporter {
	report(error: unknown, source: ClientErrorSource): void;
}

/** Builds reports from caught errors; drops noise and duplicates; never throws. */
export function createClientErrorReporter({
	send = sendClientError,
	currentPath = () => window.location.pathname,
	maxReports = MAX_REPORTS_PER_PAGE_LOAD,
}: ClientErrorReporterOptions = {}): ClientErrorReporter {
	const seen = new Set<string>();

	return {
		report(error, source) {
			const message = messageOf(error);
			if (isIgnorable(error, message)) return;

			const stack = error instanceof Error ? error.stack : undefined;
			const signature = `${source}|${message}|${stack?.split("\n", 2)[1] ?? ""}`;
			if (seen.has(signature) || seen.size >= maxReports) return;
			seen.add(signature);

			const report: ClientErrorReport = {
				message: message.slice(0, MAX_MESSAGE),
				stack: stack?.slice(0, MAX_STACK),
				path: routeOf(currentPath()),
				source,
			};
			// Reporting must never become a second failure: swallow both sync and async errors.
			try {
				send(report).catch(() => {});
			} catch {
				// ignored
			}
		},
	};
}

/** The reporter the app uses; tests create their own with createClientErrorReporter. */
export const clientErrorReporter = createClientErrorReporter();

/**
 * Reports uncaught errors and unhandled promise rejections. Errors from scripts served from another
 * origin (browser extensions, injected tools) are not the site's and are skipped. Returns a cleanup.
 */
export function installGlobalErrorReporting(
	reporter: ClientErrorReporter = clientErrorReporter,
	target: Pick<Window, "addEventListener" | "removeEventListener" | "location"> = window,
): () => void {
	const onError = (event: ErrorEvent) => {
		if (event.filename && !event.filename.startsWith(target.location.origin)) return;
		reporter.report(event.error ?? event.message, "window");
	};
	const onRejection = (event: PromiseRejectionEvent) => {
		reporter.report(event.reason, "promise");
	};
	target.addEventListener("error", onError);
	target.addEventListener("unhandledrejection", onRejection);
	return () => {
		target.removeEventListener("error", onError);
		target.removeEventListener("unhandledrejection", onRejection);
	};
}
