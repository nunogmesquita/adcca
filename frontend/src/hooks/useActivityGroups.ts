import { type ActivityGroupResponse, fetchActivities } from "@/api/client";
import { useAsync } from "./useAsync";

const NONE: ActivityGroupResponse[] = [];

/** The season's activities by sport; none while they load or when they can't be read. */
export function useActivityGroups() {
	const { data, status } = useAsync(fetchActivities, []);
	return { activities: data ?? NONE, loading: status === "loading" };
}
