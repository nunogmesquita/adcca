import { useEffect, useState } from "react";
import { type ActivityResponse, fetchAllActivities } from "../api/client";

export function usePublicActivities() {
	const [activities, setActivities] = useState<ActivityResponse[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchAllActivities()
			.then((data) => {
				setActivities(data);
				setError(null);
			})
			.catch((err) => {
				console.error("Failed to fetch activities:", err);
				setError(err.message);
			})
			.finally(() => setLoading(false));
	}, []);

	return { activities, loading, error };
}
