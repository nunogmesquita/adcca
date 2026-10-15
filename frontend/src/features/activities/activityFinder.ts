import type { ActivityResponse } from "@/api/client";

/** Every birth year some activity accepts, youngest first. */
export function availableBirthYears(activities: readonly ActivityResponse[]): number[] {
	return [...new Set(activities.flatMap((a) => a.birthYears))].sort((a, b) => b - a);
}
