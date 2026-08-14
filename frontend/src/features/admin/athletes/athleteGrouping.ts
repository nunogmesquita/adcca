import type { AthleteListItem } from "@/api/athletes";
import type { BulkPdfGroup } from "@/features/admin/shared/BulkPdfDialog";
import { safeName } from "@/utils/pdfUtils";

/**
 * Groups athletes by each of their active sports. Athletes enrolled in
 * multiple sports appear in each corresponding group. Sports are sorted
 * alphabetically; athletes within a group are sorted alphabetically by name.
 */
export function groupAthletesBySport(
	athletes: AthleteListItem[],
	zipPrefix: string,
): BulkPdfGroup[] {
	const bySport = new Map<string, AthleteListItem[]>();

	for (const athlete of athletes) {
		for (const sport of athlete.activeSports) {
			if (!bySport.has(sport)) bySport.set(sport, []);
			bySport.get(sport)?.push(athlete);
		}
	}

	return [...bySport.entries()]
		.sort(([a], [b]) => a.localeCompare(b, "pt"))
		.map(([sport, group]) => {
			const sorted = [...group].sort((a, b) => a.name.localeCompare(b.name, "pt"));
			return {
				key: sport,
				label: `${sport} (${sorted.length})`,
				athleteIds: sorted.map((a) => a.id),
				zipName: `${zipPrefix}_${safeName(sport).toLowerCase()}.zip`,
			};
		});
}
