import { fetchColoniasEnrollmentsByEdition } from "@/api/adminColonias";
import type { ColoniasEnrollmentResponse } from "@/api/colonias";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { campStatus, statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import type { AdminListConfig } from "../shared/useAdminList";

export type ColoniasEnrollmentSortField =
	| "childName"
	| "childBirthDate"
	| "parentName"
	| "parentEmail"
	| "schoolYear"
	| "amount"
	| "status"
	| "createdAt";

export const COLONIAS_ENROLLMENT_COLUMNS: AdminListConfig<
	ColoniasEnrollmentResponse,
	ColoniasEnrollmentSortField
>["columns"] = [
	{ key: "childName", label: t("admin.colonias.columns.childName"), toggleable: false },
	{ key: "childBirthDate", priority: "low", label: t("admin.colonias.columns.childBirthDate") },
	{ key: "parentName", card: "subtitle", label: t("admin.colonias.columns.parentName") },
	{ key: "parentEmail", label: t("admin.colonias.columns.parentEmail"), defaultVisible: false },
	{ key: "schoolYear", priority: "low", label: t("admin.colonias.columns.schoolYear") },
	{ key: "amount", card: "amount", label: t("admin.colonias.columns.amount") },
	{ key: "status", card: "badge", label: t("admin.colonias.columns.status") },
	{ key: "createdAt", card: "hidden", label: t("admin.colonias.columns.createdAt") },
];

export function createColoniasEnrollmentsConfig(
	editionId: string | null,
): AdminListConfig<ColoniasEnrollmentResponse, ColoniasEnrollmentSortField> {
	return {
		fetchFn: async () => {
			if (!editionId) return [];
			return fetchColoniasEnrollmentsByEdition(editionId);
		},
		columns: COLONIAS_ENROLLMENT_COLUMNS,
		grouping: {
			of: (e) => campStatus(e),
			column: "status",
			groups: [
				{ key: "PENDING", label: statusLabel("camp", "PENDING"), tone: "warning" },
				{ key: "WAITLISTED", label: statusLabel("camp", "WAITLISTED"), tone: "warning" },
				{
					key: "INVOICED",
					label: statusLabel("camp", "INVOICED"),
					tone: "success",
					collapsed: true,
				},
				{
					key: "CANCELLED",
					label: statusLabel("camp", "CANCELLED"),
					tone: "neutral",
					collapsed: true,
				},
			],
			summary: (enrollments) => money(enrollments.reduce((sum, e) => sum + (e.amount ?? 0), 0)),
		},
		defaultSortField: "createdAt",
		defaultSortDir: "desc",
		searchPlaceholder: t("admin.colonias.searchPlaceholder"),
		useSeasons: false,
		filters: [
			{
				key: "status",
				label: t("admin.colonias.filters.status"),
				placeholder: t("admin.colonias.filters.statusAll"),
				options: [
					{ value: "PENDING", label: statusLabel("camp", "PENDING") },
					{ value: "WAITLISTED", label: statusLabel("camp", "WAITLISTED") },
					{ value: "INVOICED", label: statusLabel("camp", "INVOICED") },
					{ value: "CANCELLED", label: statusLabel("camp", "CANCELLED") },
				],
			},
		],
		matchesSearch: (e, q) => matchesWords(q, e.childName, e.parentName),
		matchesFilter: (e, key, value) => {
			if (key === "status") {
				return campStatus(e) === value;
			}
			return true;
		},
		getSortValue: (e, field) => {
			switch (field) {
				case "childName":
					return e.childName;
				case "childBirthDate":
					return e.childBirthDate;
				case "parentName":
					return e.parentName;
				case "parentEmail":
					return e.parentEmail;
				case "schoolYear":
					return e.schoolYear ?? "";
				case "amount":
					return String(e.amount).padStart(8, "0");
				case "status":
					return campStatus(e);
				case "createdAt":
					return e.createdAt ?? "";
			}
		},
		exportMapper: (e) => ({
			childName: e.childName,
			childBirthDate: formatDate(e.childBirthDate),
			parentName: e.parentName,
			parentEmail: e.parentEmail,
			schoolYear: e.schoolYear ?? "",
			amount: money(e.amount),
			status: statusLabel("camp", campStatus(e)),
			createdAt: formatDateTime(e.createdAt),
		}),
	};
}

export function renderColoniasEnrollmentCell(
	e: ColoniasEnrollmentResponse,
	field: ColoniasEnrollmentSortField,
) {
	switch (field) {
		case "childName":
			return <span className="font-medium text-on-surface">{e.childName}</span>;
		case "childBirthDate":
			return <span className="text-text-light">{formatDate(e.childBirthDate)}</span>;
		case "parentName":
			return e.parentName;
		case "parentEmail":
			return (
				<span className="block truncate text-text-light" title={e.parentEmail}>
					{e.parentEmail}
				</span>
			);
		case "schoolYear":
			return <span className="text-text-light">{e.schoolYear ?? "—"}</span>;
		case "amount":
			return <span className="font-medium">{money(e.amount)}</span>;
		case "status":
			return <StatusBadge kind="camp" status={campStatus(e)} />;
		case "createdAt":
			return <span className="text-text-light">{formatDateTime(e.createdAt)}</span>;
	}
}
