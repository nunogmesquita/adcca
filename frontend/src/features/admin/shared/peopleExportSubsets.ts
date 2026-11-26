import type { ExportSubset } from "@/components/table/ExportDialog";
import { t } from "@/i18n";

const byPt = (a: string, b: string) => a.localeCompare(b, "pt");

/**
 * The "by sport" and "by person" choices of a people export (staff, athletes). Rows are matched on
 * their exported values: [sportKey] holds the sports joined by ", ", [nameKey] the person's name.
 */
export function peopleExportSubsets<T>(
	items: readonly T[],
	{
		sportsOf,
		nameOf,
		sportKey,
		nameKey = "name",
	}: {
		sportsOf: (item: T) => readonly string[];
		nameOf: (item: T) => string;
		sportKey: string;
		nameKey?: string;
	},
): ExportSubset[] {
	const sports = [...new Set(items.flatMap((i) => [...sportsOf(i)]))].sort(byPt);
	const names = [...new Set(items.map(nameOf))].sort(byPt);
	return [
		{
			key: "sport",
			label: t("table.exportRowsBySport"),
			options: sports.map((value) => ({ value, label: value })),
			matches: (row, sport) =>
				(row[sportKey] ?? "")
					.split(",")
					.map((s) => s.trim())
					.includes(sport),
		},
		{
			key: "person",
			label: t("table.exportRowsByPerson"),
			options: names.map((value) => ({ value, label: value })),
			matches: (row, name) => row[nameKey] === name,
		},
	];
}
