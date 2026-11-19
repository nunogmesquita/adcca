import type { Gender } from "@/api/coaches";
import type { ParentListItem } from "@/api/parents";
import { fetchParents } from "@/api/parents";
import { ArchivedBadge, Badge } from "@/components/ui";
import { RELATIONS } from "@/data/constants";
import { t } from "@/i18n";
import { coachTitle } from "@/utils/coachTitle";
import { money } from "@/utils/money";
import { shortName } from "@/utils/shortName";
import type { AdminListConfig } from "../shared/useAdminList";

export type ParentSortField =
	| "name"
	| "email"
	| "phone"
	| "relation"
	| "athleteCount"
	| "athleteNames"
	| "totalMonthlyFee";

const relationLabel = (key: string) => RELATIONS.find((r) => r.key === key)?.label ?? key;

export const PARENTS_COLUMNS: AdminListConfig<ParentListItem, ParentSortField>["columns"] = [
	{ key: "name", label: t("admin.parents.columns.name"), toggleable: false },
	{ key: "email", card: "hidden", label: t("admin.parents.columns.email") },
	{ key: "phone", card: "hidden", label: t("admin.parents.columns.phone") },
	{ key: "relation", priority: "low", label: t("admin.parents.columns.relation") },
	{ key: "athleteCount", priority: "low", label: t("admin.parents.columns.athleteCount") },
	{ key: "athleteNames", card: "subtitle", label: t("admin.parents.columns.athleteNames") },
	{ key: "totalMonthlyFee", card: "amount", label: t("admin.parents.columns.totalMonthlyFee") },
];

export const parentsConfig: AdminListConfig<ParentListItem, ParentSortField> = {
	fetchFn: (season) => fetchParents(false, season),
	useSeasons: true,
	columns: PARENTS_COLUMNS,
	defaultSortField: "name",
	searchPlaceholder: t("admin.parents.searchPlaceholder"),
	matchesSearch: (p, q) =>
		p.name.toLowerCase().includes(q) ||
		p.email.toLowerCase().includes(q) ||
		p.athleteNames.some((n) => n.toLowerCase().includes(q)),
	getSortValue: (item, field) => {
		switch (field) {
			case "name":
				return item.name;
			case "email":
				return item.email;
			case "phone":
				return item.phone ?? "";
			case "relation":
				return item.relation;
			case "athleteCount":
				return String(item.athleteCount).padStart(3, "0");
			case "athleteNames":
				return item.athleteNames.join(", ");
			case "totalMonthlyFee":
				return String(item.totalMonthlyFee ?? 0).padStart(10, "0");
		}
	},
	exportMapper: (p) => ({
		name: p.name,
		email: p.email,
		phone: p.phone ?? "",
		relation: relationLabel(p.relation),
		athleteCount: String(p.athleteCount),
		athleteNames: p.athleteNames.join(", "),
		totalMonthlyFee: p.totalMonthlyFee != null ? `${money(p.totalMonthlyFee)}` : "",
	}),
};

export function renderParentCell(
	row: ParentListItem,
	key: ParentSortField,
	coachParentGenders?: ReadonlyMap<string, Gender | null>,
) {
	switch (key) {
		case "name":
			return (
				<span className={`font-medium ${row.deletedAt ? "text-text-light" : "text-on-surface"}`}>
					{shortName(row.name)}
					{coachParentGenders?.has(row.id) && (
						<Badge variant="gray" className="ml-2">
							{coachTitle(coachParentGenders.get(row.id))}
						</Badge>
					)}
					{row.deletedAt && <ArchivedBadge className="ml-2" />}
				</span>
			);
		case "email":
			return row.email;
		case "phone":
			return row.phone ?? "—";
		case "relation":
			return relationLabel(row.relation);
		case "athleteCount":
			return row.athleteCount;
		case "athleteNames":
			return row.athleteNames.length > 0 ? (
				<div className="flex flex-col min-w-0">
					{row.athleteNames.map((name) => (
						<span key={name} className="truncate">
							{shortName(name)}
						</span>
					))}
				</div>
			) : (
				"—"
			);
		case "totalMonthlyFee":
			return row.totalMonthlyFee != null ? (
				<span className="font-medium text-on-surface">{money(row.totalMonthlyFee)}</span>
			) : (
				<span className="text-text-light">—</span>
			);
	}
}
