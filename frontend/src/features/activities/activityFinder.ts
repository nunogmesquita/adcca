import { useMemo, useState } from "react";
import type { ActivityResponse } from "@/api/client";

/** Every birth year some activity accepts, youngest first. */
export function availableBirthYears(activities: readonly ActivityResponse[]): number[] {
	return [...new Set(activities.flatMap((a) => a.birthYears))].sort((a, b) => b - a);
}

/** Activities open to a birth year: the regular programme first, then by sport and level. */
export function activitiesForBirthYear(
	activities: readonly ActivityResponse[],
	year: number,
): ActivityResponse[] {
	return activities
		.filter((a) => a.birthYears.includes(year))
		.sort(
			(a, b) =>
				Number(a.program !== "Regular") - Number(b.program !== "Regular") ||
				a.sport.localeCompare(b.sport, "pt") ||
				a.level.localeCompare(b.level, "pt"),
		);
}

/** State for "pick your child's birth year, see what they can do". */
export function useActivityFinder(activities: readonly ActivityResponse[]) {
	const [year, setYear] = useState<number | null>(null);
	const birthYears = useMemo(() => availableBirthYears(activities), [activities]);
	const matches = useMemo(
		() => (year === null ? [] : activitiesForBirthYear(activities, year)),
		[activities, year],
	);
	return { birthYears, year, setYear, matches };
}
