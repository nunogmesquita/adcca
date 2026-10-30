import { useCallback, useEffect, useRef } from "react";

const DEBOUNCE_MS = 500;

// Drafts hold the family's NIF, citizen card and social security numbers, so they live in
// sessionStorage: they survive a reload or a step back, but not the tab. localStorage kept them on
// the device indefinitely (a shared family computer); any copy left there is deleted on mount.
export function purgeLegacyDraft(key: string) {
	try {
		localStorage.removeItem(key);
	} catch {
		// Storage blocked: nothing to purge.
	}
}

/**
 * Persists form state to sessionStorage with debounced writes.
 * Hydrates state on mount and clears on completion.
 *
 * @param key - storage key for this form
 * @param state - current form state to persist
 * @param setState - setter to hydrate restored state
 * @param options
 * @param options.enabled - only start persisting once enabled is true (default: true)
 * @returns { clearPersistedState }
 */
export function useFormPersistence<T>(
	key: string,
	state: T,
	setState: (value: T) => void,
	options?: { enabled?: boolean },
): { clearPersistedState: () => void } {
	const enabled = options?.enabled ?? true;
	const hydratedRef = useRef(false);
	const initialEnabledRef = useRef(enabled);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	// Hydrate from sessionStorage on mount (once)
	// Only restore if enabled was true initially (meaning the form already had progress)
	// or if enabled is not specified (backwards-compatible default)
	useEffect(() => {
		if (hydratedRef.current) return;
		hydratedRef.current = true;
		purgeLegacyDraft(key);

		// If enabled starts as false, it means we're on the first step — don't restore
		if (!initialEnabledRef.current && options?.enabled !== undefined) return;

		try {
			const stored = sessionStorage.getItem(key);
			if (stored) {
				const parsed = JSON.parse(stored) as T;
				setState(parsed);
			}
		} catch {
			// Corrupted data — clear it
			sessionStorage.removeItem(key);
		}
	}, [key, setState, options?.enabled]);

	// Debounced write on state change — only when enabled
	useEffect(() => {
		if (!hydratedRef.current || !enabled) return;

		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
		}

		timerRef.current = setTimeout(() => {
			try {
				sessionStorage.setItem(key, JSON.stringify(state));
			} catch {
				// Storage full or unavailable — silently ignore
			}
		}, DEBOUNCE_MS);

		return () => {
			if (timerRef.current !== null) {
				clearTimeout(timerRef.current);
			}
		};
	}, [key, state, enabled]);

	const clearPersistedState = useCallback(() => {
		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
			timerRef.current = null;
		}
		sessionStorage.removeItem(key);
	}, [key]);

	return { clearPersistedState };
}
