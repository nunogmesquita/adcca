import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, isConnectionFailure } from "@/api/http";

/** How long changes must pause before they are saved. */
export const AUTOSAVE_DELAY_MS = 800;
/** How long to wait before trying again when the connection failed. */
export const AUTOSAVE_RETRY_MS = 10_000;

const CONFLICT = 409;

/** `conflict`: someone else saved first, so nothing more is saved until the page loads it again. */
export type AutosaveStatus = "idle" | "waiting" | "saving" | "saved" | "failed" | "conflict";

interface AutosaveOptions<T> {
	/** What is on screen, or null while it loads. */
	readonly value: T | null;
	readonly same: (a: T, b: T) => boolean;
	readonly save: (value: T) => Promise<void>;
	readonly enabled?: boolean;
	/** Told of each run of saves, for pages that must not read before it ends. */
	readonly onRun?: (run: Promise<void>) => void;
}

/**
 * Saves a value shortly after it changes, one save at a time, and at once when the page is left or
 * hidden. `reset` says what is stored, after loading or deleting; `pause` stops saving and waits
 * for the save under way.
 */
export function useAutosave<T>({ value, same, save, enabled = true, onRun }: AutosaveOptions<T>) {
	const [status, setStatus] = useState<AutosaveStatus>("idle");
	const [error, setError] = useState<unknown>(null);
	const latest = useRef({ value, same, save, enabled, onRun });
	latest.current = { value, same, save, enabled, onRun };
	const stored = useRef<T | null>(null);
	const stopped = useRef(false);
	const running = useRef<Promise<void> | null>(null);
	const again = useRef(false);

	const pending = useCallback((): T | null => {
		const { value: now, same: equal, enabled: on } = latest.current;
		if (!on || stopped.current || now == null || stored.current == null) return null;
		return equal(now, stored.current) ? null : now;
	}, []);

	/** Saves what changed now, and whatever changes meanwhile if asked again before it ends. */
	const flush = useCallback((): Promise<void> => {
		if (running.current) {
			again.current = true;
			return running.current;
		}
		if (pending() == null) return Promise.resolve();
		const run = (async () => {
			try {
				do {
					again.current = false;
					const next = pending();
					if (next == null) break;
					setStatus("saving");
					await latest.current.save(next);
					stored.current = next;
				} while (again.current);
				setError(null);
				setStatus(pending() == null ? "saved" : "waiting");
			} catch (err) {
				const conflict = err instanceof ApiError && err.status === CONFLICT;
				if (conflict) stopped.current = true;
				setError(err);
				setStatus(conflict ? "conflict" : "failed");
			} finally {
				running.current = null;
			}
		})();
		running.current = run;
		latest.current.onRun?.(run);
		return run;
	}, [pending]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: value is a trigger: each change starts the wait over
	useEffect(() => {
		if (pending() == null) {
			// Changed back to what is stored: nothing is left to save.
			setStatus((now) => (now === "waiting" || now === "failed" ? "saved" : now));
			return;
		}
		setStatus((now) => (now === "saving" ? now : "waiting"));
		const timer = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
		return () => clearTimeout(timer);
	}, [value, pending, flush]);

	useEffect(() => {
		if (status !== "failed" || !isConnectionFailure(error)) return;
		const retry = () => void flush();
		const timer = setTimeout(retry, AUTOSAVE_RETRY_MS);
		window.addEventListener("online", retry);
		return () => {
			clearTimeout(timer);
			window.removeEventListener("online", retry);
		};
	}, [status, error, flush]);

	useEffect(() => {
		const hidden = () => {
			if (document.visibilityState === "hidden") void flush();
		};
		const leaving = (event: BeforeUnloadEvent) => {
			if (pending() == null) return;
			event.preventDefault();
			void flush();
		};
		document.addEventListener("visibilitychange", hidden);
		window.addEventListener("beforeunload", leaving);
		return () => {
			document.removeEventListener("visibilitychange", hidden);
			window.removeEventListener("beforeunload", leaving);
			void flush();
		};
	}, [flush, pending]);

	const reset = useCallback((value: T) => {
		stored.current = value;
		stopped.current = false;
		setError(null);
		setStatus("idle");
	}, []);

	const pause = useCallback(async () => {
		stopped.current = true;
		await running.current;
	}, []);

	/** Saves again after a pause that changed nothing. */
	const resume = useCallback(() => {
		stopped.current = false;
		return flush();
	}, [flush]);

	return { status, error, flush, reset, pause, resume };
}
