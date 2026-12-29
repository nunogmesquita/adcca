import { useEffect, useState } from "react";
import { reportRequestFailure } from "@/components/ui/ErrorToast";

interface CampEditionsApi<E> {
	fetch: (season: string) => Promise<E[]>;
	open: (id: string) => Promise<E>;
	close: (id: string) => Promise<E>;
}

/**
 * The editions of a camp in one season, and opening or closing one to sign-ups. [api] and
 * [onLoaded] keep their identity between renders: a new one loads the editions again.
 */
export function useCampEditions<E extends { id: string; isOpen: boolean }>(
	season: string,
	api: CampEditionsApi<E>,
	onLoaded?: (editions: E[]) => void,
) {
	const [all, setAll] = useState<E[]>([]);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		if (!season) return;
		setLoading(true);
		api
			.fetch(season)
			.then((loaded) => {
				setAll(loaded);
				onLoaded?.(loaded);
			})
			.catch(reportRequestFailure)
			.finally(() => setLoading(false));
	}, [season, api, onLoaded]);

	async function toggleOpen(edition: E) {
		try {
			const updated = await (edition.isOpen ? api.close(edition.id) : api.open(edition.id));
			setAll((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
		} catch (err) {
			reportRequestFailure(err);
		}
	}

	function remove(id: string) {
		setAll((prev) => prev.filter((e) => e.id !== id));
	}

	return { all, loading, toggleOpen, remove };
}
