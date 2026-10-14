import { useEffect, useState } from "react";
import { type ActiveSeason, fetchActiveSeason } from "@/api/client";

let cachedSeason: ActiveSeason | null = null;
let fetchPromise: Promise<ActiveSeason> | null = null;

/**
 * Returns the active season name (and its end date) fetched from the backend.
 * Caches the result globally so only one request is made per session. A failed request is not
 * cached: the next component that mounts asks again.
 */
export function useActiveSeason(): {
	season: string | null;
	endDate: string | null;
	loading: boolean;
} {
	const [data, setData] = useState<ActiveSeason | null>(cachedSeason);
	const [loading, setLoading] = useState(cachedSeason === null);

	useEffect(() => {
		if (cachedSeason) {
			setData(cachedSeason);
			setLoading(false);
			return;
		}

		let cancelled = false;
		fetchPromise ??= fetchActiveSeason().then(
			(result) => {
				cachedSeason = result;
				return result;
			},
			(err: unknown) => {
				fetchPromise = null;
				throw err;
			},
		);

		fetchPromise
			.then((result) => {
				if (cancelled) return;
				setData(result);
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

	return { season: data?.name ?? null, endDate: data?.endDate ?? null, loading };
}
