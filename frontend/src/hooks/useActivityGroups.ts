import { useEffect, useState } from "react";
import { type ActivityGroupResponse, fetchActivities } from "../api/client";

export function useActivityGroups() {
	const [activities, setActivities] = useState<ActivityGroupResponse[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchActivities()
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
