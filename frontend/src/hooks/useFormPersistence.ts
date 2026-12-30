import { useCallback, useEffect, useRef } from "react";

const DEBOUNCE_MS = 500;

/**
 * Keeps what is typed in a form while its browser tab is open, so a failed save, a reload or a step
 * back doesn't cost it: [state] is saved after a pause in typing and handed to [setState] when the
 * form opens again. Only for forms without personal data, since the draft sits in the browser.
 *
 * @param options.enabled false where there is nothing to keep, such as editing a saved record
 * @returns clearPersistedState, to call once the form is sent
 */
export function useFormPersistence<T>(
	key: string,
	state: T,
	setState: (value: T) => void,
	{ enabled = true }: { enabled?: boolean } = {},
): { clearPersistedState: () => void } {
	const hydratedRef = useRef(false);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	// Hydrate from sessionStorage on mount (once)
	useEffect(() => {
		if (hydratedRef.current || !enabled) return;
		hydratedRef.current = true;
		try {
			const stored = sessionStorage.getItem(key);
			if (stored) setState(JSON.parse(stored) as T);
		} catch {
			// Corrupted data — clear it
			sessionStorage.removeItem(key);
		}
	}, [key, setState, enabled]);

	// Debounced write on state change
	useEffect(() => {
		if (!enabled) return;
		const timer = setTimeout(() => {
			try {
				sessionStorage.setItem(key, JSON.stringify(state));
			} catch {
				// Storage full or unavailable — silently ignore
			}
		}, DEBOUNCE_MS);
		timerRef.current = timer;
		return () => clearTimeout(timer);
	}, [key, state, enabled]);

	const clearPersistedState = useCallback(() => {
		if (timerRef.current !== null) clearTimeout(timerRef.current);
		sessionStorage.removeItem(key);
	}, [key]);

	return { clearPersistedState };
}
