import type { ExerciseSummary } from "@/api/coachLibrary";

/**
 * The list once an exercise is starred or not: the starred ones first, then by the newest change,
 * as the server gives them. With [onlyFavourites] one that loses its star leaves the list.
 */
export function withFavourite(
	items: readonly ExerciseSummary[],
	id: string,
	favourite: boolean,
	onlyFavourites = false,
): ExerciseSummary[] {
	return items
		.map((e) => (e.id === id ? { ...e, favourite } : e))
		.filter((e) => !onlyFavourites || e.favourite)
		.sort(
			(a, b) =>
				Number(b.favourite ?? false) - Number(a.favourite ?? false) ||
				b.updatedAt.localeCompare(a.updatedAt),
		);
}
