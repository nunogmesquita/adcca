import { type SetStateAction, useCallback, useEffect, useRef, useState } from "react";

export type AsyncState<T> =
	| { status: "loading"; data: null; error: null }
	| { status: "error"; data: null; error: unknown }
	| { status: "ready"; data: T; error: null };

/**
 * Runs [load] on mount and whenever [deps] change, and tracks its result. A response that arrives
 * after a newer request started, or after unmount, is dropped, so a slow first answer never
 * overwrites a newer one. `reload` runs it again, for a retry button; `refresh` does too, with what is
 * shown staying until the new answer arrives; `setData` puts what a save answered in place of what was
 * loaded.
 */
export function useAsync<T>(
	load: () => Promise<T>,
	deps: readonly unknown[],
	enabled = true,
): AsyncState<T> & {
	reload: () => void;
	refresh: () => void;
	setData: (next: SetStateAction<T>) => void;
} {
	const [state, setState] = useState<AsyncState<T>>({
		status: "loading",
		data: null,
		error: null,
	});
	const [attempt, setAttempt] = useState(0);
	const quiet = useRef(false);
	const reload = useCallback(() => setAttempt((n) => n + 1), []);
	const refresh = useCallback(() => {
		quiet.current = true;
		setAttempt((n) => n + 1);
	}, []);
	const setData = useCallback((next: SetStateAction<T>) => {
		setState((s) => {
			if (!(next instanceof Function)) return { status: "ready", data: next, error: null };
			return s.status === "ready" ? { ...s, data: next(s.data) } : s;
		});
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: the caller's deps decide when to load again
	useEffect(() => {
		if (!enabled) return;
		let current = true;
		if (!quiet.current) setState({ status: "loading", data: null, error: null });
		quiet.current = false;
		load().then(
			(data) => current && setState({ status: "ready", data, error: null }),
			(error: unknown) => current && setState({ status: "error", data: null, error }),
		);
		return () => {
			current = false;
		};
	}, [...deps, enabled, attempt]);

	return { ...state, reload, refresh, setData };
}
