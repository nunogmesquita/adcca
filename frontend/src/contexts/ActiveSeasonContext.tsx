import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { fetchActiveSeasonName } from "@/api/seasons";

/**
 * - "unknown": no provider (e.g. the coach panel) — callers fetch as they always did.
 * - "none": the backend has no active season, so season-defaulting endpoints would 404.
 * - "error": the lookup itself failed; callers should not assume either way.
 */
export type ActiveSeasonStatus = "unknown" | "loading" | "active" | "none" | "error";

interface ActiveSeasonValue {
	status: ActiveSeasonStatus;
	activeSeason: string | null;
	refresh: () => void;
}

/** Exported for tests that need a given active season without the provider's request. */
export const ActiveSeasonContext = createContext<ActiveSeasonValue>({
	status: "unknown",
	activeSeason: null,
	refresh: () => {},
});

export function ActiveSeasonProvider({ children }: Readonly<{ children: ReactNode }>) {
	const [status, setStatus] = useState<ActiveSeasonStatus>("loading");
	const [activeSeason, setActiveSeason] = useState<string | null>(null);

	const refresh = useCallback(() => {
		fetchActiveSeasonName()
			.then((name) => {
				setActiveSeason(name);
				setStatus(name ? "active" : "none");
			})
			.catch(() => {
				setActiveSeason(null);
				setStatus("error");
			});
	}, []);

	useEffect(() => {
		refresh();
	}, [refresh]);

	return (
		<ActiveSeasonContext.Provider value={{ status, activeSeason, refresh }}>
			{children}
		</ActiveSeasonContext.Provider>
	);
}

export function useActiveSeasonStatus(): ActiveSeasonValue {
	return useContext(ActiveSeasonContext);
}
