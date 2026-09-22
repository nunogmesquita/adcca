import { useEffect, useState } from "react";
import { type ActivityResponse, fetchAllActivities } from "../api/client";

export function usePublicActivities() {
	const [activities, setActivities] = useState<ActivityResponse[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		fetchAllActivities()
			.then((data) => {
				if (cancelled) return;
				setActivities(data);
				setError(null);
			})
			.catch((err) => {
				if (cancelled) return;
				console.error("Failed to fetch activities:", err);
				setError(err.message);
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	return { activities, loading, error };
}
