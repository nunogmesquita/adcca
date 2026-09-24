import { useCallback, useEffect, useState } from "react";
import { type DuplicateReview, fetchPendingDuplicateReviews } from "@/api/duplicateReviews";

const POLL_MS = 60_000;

/**
 * Polls the pending duplicate-review queue for the admin notification bell. Refreshes on mount,
 * on an interval, and on window focus. Exposes a manual refresh for use after resolve/dismiss.
 */
export function useDuplicateReviews() {
	const [reviews, setReviews] = useState<DuplicateReview[]>([]);

	const refresh = useCallback(async () => {
		try {
			setReviews(await fetchPendingDuplicateReviews());
		} catch {
			// Bell is best-effort; ignore transient errors.
		}
	}, []);

	useEffect(() => {
		refresh();
		const timer = setInterval(refresh, POLL_MS);
		const onFocus = () => refresh();
		window.addEventListener("focus", onFocus);
		return () => {
			clearInterval(timer);
			window.removeEventListener("focus", onFocus);
		};
	}, [refresh]);

	return { reviews, count: reviews.length, refresh };
}
