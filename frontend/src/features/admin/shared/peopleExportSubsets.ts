import type { ExportSubset } from "@/components/table/ExportDialog";
import { t } from "@/i18n";
import { optionsOf } from "@/utils/portugueseOrder";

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
	return [
		{
			key: "sport",
			label: t("table.exportRowsBySport"),
			options: optionsOf(items.flatMap((i) => [...sportsOf(i)])),
			matches: (row, sport) =>
				(row[sportKey] ?? "")
					.split(",")
					.map((s) => s.trim())
					.includes(sport),
		},
		{
			key: "person",
			label: t("table.exportRowsByPerson"),
			options: optionsOf(items.map(nameOf)),
			matches: (row, name) => row[nameKey] === name,
		},
	];
}
