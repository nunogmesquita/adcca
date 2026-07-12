import { useEffect, useState } from "react";
import { type ActivityResponse, fetchActivities } from "../api/client";
import { type Activity, activities as fallbackActivities } from "../data/activities";

export function useActivities() {
	const [activities, setActivities] = useState<Activity[]>(fallbackActivities);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchActivities()
			.then((data) => {
				setActivities(data.map(mapResponseToActivity));
				setError(null);
			})
			.catch((err) => {
				console.warn("Failed to fetch activities from API, using fallback data:", err);
				setActivities(fallbackActivities);
				setError(err.message);
			})
			.finally(() => setLoading(false));
	}, []);

	return { activities, loading, error };
}

function mapResponseToActivity(r: ActivityResponse): Activity {
	return {
		sport: r.sport,
		level: r.level,
		schoolYears: r.schoolYears,
		birthYears: r.birthYears,
		competition: "",
		days: r.days,
		schedule: r.schedule,
		coach: r.coach ?? "A definir",
		price: r.price,
		location: r.location,
		start: r.startDate ?? "",
		type: r.type,
		note: r.note ?? undefined,
	};
}
