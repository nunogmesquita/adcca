import type { Gender } from "@/api/coaches";
import type { ParentListItem } from "@/api/parents";
import { fetchParents } from "@/api/parents";
import { ArchivedBadge, Badge } from "@/components/ui";
import { RELATIONS } from "@/data/constants";
import { t } from "@/i18n";
import { coachTitle } from "@/utils/coachTitle";
import { formatDate } from "@/utils/dateUtils";
import { idDocumentLabel } from "@/utils/idDocuments";
import { money } from "@/utils/money";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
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

/**
 * What a coach is not shown, in the table or the export: what families pay and their discounts,
 * how many children they have (the server names only those in the coach's teams), and of the
 * identity document only the number.
 */
export const COACH_HIDDEN_PARENT_FIELDS: ReadonlySet<string> = new Set([
	"totalMonthlyFee",
	"athleteCount",
	"isCoachChild",
	"nif",
	"idDocumentType",
	"ccValidity",
]);

/** Beyond the table's columns: the rest of the record, none ticked by default. */
const EXTRA_EXPORT_COLUMNS = [
	{ key: "nif", label: t("admin.shared.fieldLabels.nif") },
	{ key: "idDocumentType", label: t("components.idDocument.exportType") },
	{ key: "cc", label: t("components.idDocument.numberLabel") },
	{ key: "ccValidity", label: t("components.idDocument.validityLabel") },
	{ key: "whatsAppConsent", label: t("admin.shared.fieldLabels.whatsAppConsent") },
	{ key: "isCoachChild", label: t("admin.parents.form.coachChildDiscount") },
];

export const parentsConfig: AdminListConfig<ParentListItem, ParentSortField> = {
	fetchFn: (season) => fetchParents(false, season),
	useSeasons: true,
	columns: PARENTS_COLUMNS,
	exportColumns: [
		...PARENTS_COLUMNS.map(({ key, label }) => ({ key, label })),
		...EXTRA_EXPORT_COLUMNS,
	],
	defaultSortField: "name",
	searchPlaceholder: t("admin.parents.searchPlaceholder"),
	matchesSearch: (p, q) => matchesWords(q, p.name, p.email, ...p.athleteNames),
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
		nif: p.nif ?? "",
		idDocumentType: p.cc ? idDocumentLabel(p.idDocumentType) : "",
		cc: p.cc ?? "",
		ccValidity: formatDate(p.ccValidity ?? null),
		whatsAppConsent: p.whatsAppConsent ? t("common.yes") : t("common.no"),
		isCoachChild: p.isCoachChild ? t("common.yes") : t("common.no"),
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
