/** JavaScript's own errors: a bug in the page, with a message in English for developers. */
const BUGS = new Set(["TypeError", "RangeError", "ReferenceError", "SyntaxError"]);

/**
 * What to tell the user about [error]: the server's reason or that there is no connection (both in
 * Portuguese), or [fallback] when the message is not meant for them.
 */
export function errorMessage<F extends string | null>(error: unknown, fallback: F): string | F {
	if (!(error instanceof Error) || BUGS.has(error.name)) return fallback;
	return error.message || fallback;
}
