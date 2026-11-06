import type { ActivityResponse } from "@/api/client";

/** Every birth year some activity accepts, youngest first. */
export function availableBirthYears(activities: readonly ActivityResponse[]): number[] {
	return [...new Set(activities.flatMap((a) => a.birthYears))].sort((a, b) => b - a);
}

/**
 * Activities ordered for a list grouped by sport: by sport name, then youngest group first, so
 * all of one sport's groups sit together under a single heading. The API returns them unsorted.
 */
export function sortBySportThenAge(activities: readonly ActivityResponse[]): ActivityResponse[] {
	const youngest = (a: ActivityResponse) => Math.max(0, ...a.birthYears);
	return [...activities].sort(
		(a, b) =>
			a.sport.localeCompare(b.sport, "pt") ||
			youngest(b) - youngest(a) ||
			a.level.localeCompare(b.level, "pt"),
	);
}
