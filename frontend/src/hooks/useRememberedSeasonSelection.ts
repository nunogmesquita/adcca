import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { fetchSeasons, type Season } from "@/api/seasons";
import type { SeasonSelection } from "@/hooks/useSeasonSelection";

const STORAGE_PREFIX = "adcca.season.";

function readStored(key: string): string | null {
	try {
		return sessionStorage.getItem(STORAGE_PREFIX + key);
	} catch {
		// Storage unavailable: the address and the active season still work.
		return null;
	}
}

function store(key: string, season: string) {
	try {
		sessionStorage.setItem(STORAGE_PREFIX + key, season);
	} catch {
		// Storage unavailable: the choice lasts while the address keeps it.
	}
}

/**
 * The season a list page shows, kept so that coming back to the list finds it where it was: the
 * address carries it (?epoca=2025/2026, kept by Back and by shared links) and this browser tab
 * remembers it under [key] for the links that come back without it (e.g. from an athlete's
 * page). Without either, the active season.
 */
export function useRememberedSeasonSelection(
	key: string,
): SeasonSelection & { loaded: boolean; loadFailed: boolean } {
	const [params, setParams] = useSearchParams();
	const [wanted] = useState(() => params.get("epoca") ?? readStored(key));
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelected] = useState("");
	const [loaded, setLoaded] = useState(false);
	const [loadFailed, setLoadFailed] = useState(false);

	useEffect(() => {
		fetchSeasons()
			.then((data) => {
				setSeasons(data);
				const start = data.find((s) => s.name === wanted) ?? data.find((s) => s.active);
				if (start) setSelected(start.name);
			})
			.catch(() => {
				setSeasons([]);
				setLoadFailed(true);
			})
			.finally(() => setLoaded(true));
	}, [wanted]);

	const setSelectedSeason = useCallback(
		(season: string) => {
			setSelected(season);
			store(key, season);
			setParams(
				(prev) => {
					const next = new URLSearchParams(prev);
					next.set("epoca", season);
					return next;
				},
				{ replace: true },
			);
		},
		[key, setParams],
	);

	return { seasons, selectedSeason, setSelectedSeason, loaded, loadFailed };
}
