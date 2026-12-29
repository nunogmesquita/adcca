import type { ActivitySelection } from "@/api/client";

/** An activity is told apart from the others by its sport and level. */
export function sameActivity(a: ActivitySelection, b: ActivitySelection): boolean {
	return a.sport === b.sport && a.level === b.level;
}

/** Whether [activity] is one of [list]. */
export function includesActivity(list: ActivitySelection[], activity: ActivitySelection): boolean {
	return list.some((other) => sameActivity(other, activity));
}

/** [list] without [activity] if it was there, with it at the end if it wasn't. */
export function toggleActivity(
	list: ActivitySelection[],
	{ sport, level }: ActivitySelection,
): ActivitySelection[] {
	const without = list.filter((other) => !sameActivity(other, { sport, level }));
	return without.length < list.length ? without : [...list, { sport, level }];
}
