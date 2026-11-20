import { useEffect, useState } from "react";

/** How long typing must pause before a search goes out. */
export const SEARCH_DELAY_MS = 250;

/**
 * The value once it has stopped changing for `delay` ms; the first value comes through at once.
 * For search boxes: fetch on the debounced value so each keystroke doesn't send a request.
 */
export function useDebouncedValue<T>(value: T, delay = SEARCH_DELAY_MS): T {
	const [debounced, setDebounced] = useState(value);
	useEffect(() => {
		const timer = setTimeout(() => setDebounced(value), delay);
		return () => clearTimeout(timer);
	}, [value, delay]);
	return debounced;
}
