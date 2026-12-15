const STORAGE_PREFIX = "adcca.list.";

/** What a list keeps for this browser tab, so coming back from a record finds it as it was left. */
export interface RememberedListState {
	search: string;
	filterValues: Record<string, string>;
	sortField: string;
	sortDir: "asc" | "desc";
}

/** The list's key: its page's address, so each list (and each edition's list) keeps its own. */
export function currentListKey(): string {
	return typeof window === "undefined" ? "" : window.location.pathname;
}

export function readListState(key: string): Partial<RememberedListState> | null {
	try {
		const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
		if (!raw) return null;
		const parsed: unknown = JSON.parse(raw);
		return parsed && typeof parsed === "object" ? (parsed as Partial<RememberedListState>) : null;
	} catch {
		// Storage unavailable or an unreadable entry: the list starts as new.
		return null;
	}
}

export function storeListState(key: string, state: RememberedListState) {
	try {
		sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(state));
	} catch {
		// Storage unavailable: the list keeps its state while it stays open.
	}
}
