import { useEffect, useState } from "react";
import { fetchActiveSeason } from "@/api/client";

let cachedSeason: string | null = null;
let fetchPromise: Promise<string> | null = null;

/**
 * Returns the active season name fetched from the backend.
 * Caches the result globally so only one request is made per session. A failed request is not
 * cached: the next component that mounts asks again.
 */
export function useActiveSeason(): { season: string | null; loading: boolean } {
	const [season, setSeason] = useState<string | null>(cachedSeason);
	const [loading, setLoading] = useState(cachedSeason === null);

	useEffect(() => {
		if (cachedSeason) {
			setSeason(cachedSeason);
			setLoading(false);
			return;
		}

		let cancelled = false;
		fetchPromise ??= fetchActiveSeason().then(
			(data) => {
				cachedSeason = data.name;
				return data.name;
			},
			(err: unknown) => {
				fetchPromise = null;
				throw err;
			},
		);

		fetchPromise
			.then((name) => {
				if (cancelled) return;
				setSeason(name);
				setLoading(false);
			})
			.catch(() => {
				if (cancelled) return;
				setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	return { season, loading };
}
