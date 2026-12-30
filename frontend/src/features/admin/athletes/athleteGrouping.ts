import type { AthleteListItem } from "@/api/athletes";
import type { SelectionGroup } from "@/features/admin/shared/BulkSelectionList";
import { safeName } from "@/utils/pdfUtils";
import { byName, byPt } from "@/utils/portugueseOrder";

/**
 * Groups athletes by each of their active sports. Athletes enrolled in
 * multiple sports appear in each corresponding group. Sports are sorted
 * alphabetically; athletes within a group are sorted alphabetically by name.
 */
export function groupAthletesBySport(
	athletes: readonly AthleteListItem[],
	zipPrefix: string,
): SelectionGroup<AthleteListItem>[] {
	const bySport = new Map<string, AthleteListItem[]>();

	for (const athlete of athletes) {
		for (const sport of athlete.activeSports) {
			if (!bySport.has(sport)) bySport.set(sport, []);
			bySport.get(sport)?.push(athlete);
		}
	}

	return [...bySport.entries()]
		.sort(([a], [b]) => byPt(a, b))
		.map(([sport, group]) => {
			const sorted = [...group].sort(byName);
			return {
				key: sport,
				label: `${sport} (${sorted.length})`,
				items: sorted,
				zipName: `${zipPrefix}_${safeName(sport).toLowerCase()}.zip`,
			};
		});
}
