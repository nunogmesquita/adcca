import { useCallback, useEffect, useRef } from "react";

const DEBOUNCE_MS = 500;

/**
 * Persists form state to localStorage with debounced writes.
 * Hydrates state on mount and clears on completion.
 *
 * @param key - localStorage key for this form
 * @param state - current form state to persist
 * @param setState - setter to hydrate restored state
 * @returns { clearPersistedState, isHydrated }
 */
export function useFormPersistence<T>(
	key: string,
	state: T,
	setState: (value: T) => void,
): { clearPersistedState: () => void } {
	const hydratedRef = useRef(false);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	// Hydrate from localStorage on mount (once)
	useEffect(() => {
		if (hydratedRef.current) return;
		hydratedRef.current = true;

		try {
			const stored = localStorage.getItem(key);
			if (stored) {
				const parsed = JSON.parse(stored) as T;
				setState(parsed);
			}
		} catch {
			// Corrupted data — clear it
			localStorage.removeItem(key);
		}
	}, [key, setState]);

	// Debounced write on state change (skip first render before hydration)
	useEffect(() => {
		if (!hydratedRef.current) return;

		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
		}

		timerRef.current = setTimeout(() => {
			try {
				localStorage.setItem(key, JSON.stringify(state));
			} catch {
				// Storage full or unavailable — silently ignore
			}
		}, DEBOUNCE_MS);

		return () => {
			if (timerRef.current !== null) {
				clearTimeout(timerRef.current);
			}
		};
	}, [key, state]);

	const clearPersistedState = useCallback(() => {
		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
			timerRef.current = null;
		}
		localStorage.removeItem(key);
	}, [key]);

	return { clearPersistedState };
}
