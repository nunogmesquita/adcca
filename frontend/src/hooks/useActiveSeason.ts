import { fetchActiveSeason } from "@/api/client";
import { sharedRequest, useSharedRequest } from "./useSharedRequest";

const activeSeason = sharedRequest(() => fetchActiveSeason());

/** The active season's name and end date. */
export function useActiveSeason() {
	const { data, loading } = useSharedRequest(activeSeason);
	return { season: data?.name ?? null, endDate: data?.endDate ?? null, loading };
}
