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

/** Younger than every birth year the activity lists: not eligible, but an admin may allow it. */
export function isPlayingUp(activity: ActivityGroupResponse, athlete: Athlete): boolean {
	return (
		athlete.birthYear !== null &&
		activity.birthYears.length > 0 &&
		Math.max(...activity.birthYears) < athlete.birthYear
	);
}

/** The levels of [sport] an admin may enrol the athlete in: eligible ones and the one-up ones. */
export function levelsOpenToAdmin(
	activities: ActivityGroupResponse[],
	sport: string,
	athlete: Athlete,
): string[] {
	return activities
		.filter((a) => a.sport === sport && (isEligible(a, athlete) || isPlayingUp(a, athlete)))
		.map((a) => a.level);
}

/**
 * The sports an admin may enrol the athlete in: those with a level open to them (see
 * [levelsOpenToAdmin]). Sports in [keep] stay listed regardless, so a row already picked keeps
 * its sport.
 */
export function sportsOpenToAdmin(
	activities: ActivityGroupResponse[],
	sports: string[],
	athlete: Athlete,
	keep: string[] = [],
): string[] {
	return sports.filter(
		(sport) => keep.includes(sport) || levelsOpenToAdmin(activities, sport, athlete).length > 0,
	);
}
