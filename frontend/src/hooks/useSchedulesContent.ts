import { useEffect, useState } from "react";
import {
	fetchSchedulesContent,
	SCHEDULES_CONTENT_FALLBACK,
	type SchedulesContentResponse,
} from "../api/client";

let cachedContent: SchedulesContentResponse | null = null;
let fetchPromise: Promise<SchedulesContentResponse> | null = null;

/**
 * Returns the admin-managed schedules page content (discount percentages and
 * free-text info items). Falls back to static defaults if the request fails
 * (fetchSchedulesContent already handles that), and caches the result
 * globally so only one request is made per session. The fallback is shown but never cached, so
 * a failed request does not pin the default discounts for the rest of the session.
 */
export function useSchedulesContent(): { content: SchedulesContentResponse; loading: boolean } {
	const [content, setContent] = useState<SchedulesContentResponse>(
		cachedContent ?? SCHEDULES_CONTENT_FALLBACK,
	);
	const [loading, setLoading] = useState(cachedContent === null);

	useEffect(() => {
		if (cachedContent) {
			setContent(cachedContent);
			setLoading(false);
			return;
		}

		let cancelled = false;
		fetchPromise ??= fetchSchedulesContent().then((data) => {
			if (data === SCHEDULES_CONTENT_FALLBACK) fetchPromise = null;
			else cachedContent = data;
			return data;
		});

		fetchPromise.then((data) => {
			if (cancelled) return;
			setContent(data);
			setLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, []);

	return { content, loading };
}
