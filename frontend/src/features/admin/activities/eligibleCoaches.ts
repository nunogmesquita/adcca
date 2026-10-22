import type { Coach } from "@/api/coaches";

/**
 * The coaches that can lead an activity of this sport: active coaches (not staff) who train it.
 * The coach already selected stays in the list so an existing assignment is never hidden.
 */
export function eligibleCoaches(coaches: Coach[], sport: string, currentCoachId: string): Coach[] {
	return coaches.filter(
		(c) => c.id === currentCoachId || (c.active && c.kind === "COACH" && c.sports.includes(sport)),
	);
}
