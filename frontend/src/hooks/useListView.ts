import { useCallback, useState } from "react";

/** How a list of people is shown: the table, or a grid of photos. */
export type ListView = "table" | "photos";

const STORAGE_PREFIX = "adcca.listView.";

function readStored(key: string): ListView {
	try {
		return localStorage.getItem(STORAGE_PREFIX + key) === "photos" ? "photos" : "table";
	} catch {
		// Storage unavailable.
		return "table";
	}
}

/**
 * The view chosen for one list, remembered in this browser under `key` so each list keeps its
 * own choice.
 */
export function useListView(key: string): [ListView, (view: ListView) => void] {
	const [view, setView] = useState<ListView>(() => readStored(key));
	const change = useCallback(
		(next: ListView) => {
			setView(next);
			try {
				localStorage.setItem(STORAGE_PREFIX + key, next);
			} catch {
				// Storage unavailable: the choice lasts for this page only.
			}
		},
		[key],
	);
	return [view, change];
}
