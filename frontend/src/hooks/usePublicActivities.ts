import { type ActivityResponse, fetchAllActivities } from "@/api/client";
import { useAsync } from "./useAsync";

const NONE: ActivityResponse[] = [];

/** Every activity of the season, one by one; none while they load or when they can't be read. */
export function usePublicActivities() {
	const { data, status } = useAsync(fetchAllActivities, []);
	return { activities: data ?? NONE, loading: status === "loading" };
}
