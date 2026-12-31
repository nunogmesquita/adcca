import type { ActivityGroupResponse } from "@/api/client";

interface Athlete {
	birthYear: number | null;
	schoolYear: string;
}

/** Eligible when the athlete's birth year or school year is one the activity lists. */
export function isEligible(activity: ActivityGroupResponse, athlete: Athlete): boolean {
	const byBirth = athlete.birthYear !== null && activity.birthYears.includes(athlete.birthYear);
	const bySchool = athlete.schoolYear !== "" && activity.schoolYears.includes(athlete.schoolYear);
	return byBirth || bySchool;
}
