import { fetchColoniaEnrollmentsByEdition } from "@/api/adminColonias";
import type { ColoniaEnrollmentResponse } from "@/api/colonias";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/schoolYear";
import type { AdminListConfig } from "../shared/useAdminList";

export type ColoniaEnrollmentSortField =
	| "childName"
	| "childBirthDate"
	| "parentName"
	| "parentEmail"
	| "schoolYear"
	| "amount"
	| "status"
	| "createdAt";

export const COLONIA_ENROLLMENT_COLUMNS: AdminListConfig<
	ColoniaEnrollmentResponse,
	ColoniaEnrollmentSortField
>["columns"] = [
	{ key: "childName", label: t("admin.colonias.columns.childName"), toggleable: false },
	{ key: "childBirthDate", label: t("admin.colonias.columns.childBirthDate") },
	{ key: "parentName", label: t("admin.colonias.columns.parentName") },
	{ key: "parentEmail", label: t("admin.colonias.columns.parentEmail"), defaultVisible: false },
	{ key: "schoolYear", label: t("admin.colonias.columns.schoolYear") },
	{ key: "amount", label: t("admin.colonias.columns.amount") },
	{ key: "status", label: t("admin.colonias.columns.status") },
	{ key: "createdAt", label: t("admin.colonias.columns.createdAt") },
];

export function createColoniasEnrollmentsConfig(
	editionId: string | null,
): AdminListConfig<ColoniaEnrollmentResponse, ColoniaEnrollmentSortField> {
	return {
		fetchFn: async () => {
			if (!editionId) return [];
			return fetchColoniaEnrollmentsByEdition(editionId);
		},
		columns: COLONIA_ENROLLMENT_COLUMNS,
		defaultSortField: "createdAt",
		defaultSortDir: "desc",
		searchPlaceholder: t("admin.feriasDesportivas.searchPlaceholder"),
		useSeasons: false,
		filters: [
			{
				key: "status",
				label: t("admin.colonias.filters.status"),
				placeholder: t("admin.colonias.filters.statusAll"),
				options: [
					{ value: "PENDING", label: t("admin.colonias.filters.statusPending") },
					{ value: "INVOICED", label: t("admin.colonias.filters.statusInvoiced") },
					{ value: "CANCELLED", label: t("admin.colonias.filters.statusCancelled") },
				],
			},
		],
		matchesSearch: (e, q) =>
			e.childName.toLowerCase().includes(q) || e.parentName.toLowerCase().includes(q),
		matchesFilter: (e, key, value) => {
			if (key === "status") {
				return e.status === value;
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
					return e.status;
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
			amount: t("common.currency.eurSymbol", { amount: e.amount.toFixed(2) }),
			status: statusLabel(e.status),
			createdAt: formatDateTime(e.createdAt),
		}),
	};
}

function statusLabel(status: string): string {
	switch (status) {
		case "PENDING":
			return t("admin.colonias.filters.statusPending");
		case "INVOICED":
			return t("admin.colonias.filters.statusInvoiced");
		case "CANCELLED":
			return t("admin.colonias.filters.statusCancelled");
		default:
			return status;
	}
}

function statusBadge(status: string) {
	const colors: Record<string, string> = {
		PENDING: "bg-status-warning-bg text-status-warning-text",
		INVOICED: "bg-status-success-bg text-status-success-text",
		CANCELLED: "bg-status-danger-bg text-status-danger-text",
	};
	return (
		<span
			className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[status] ?? "bg-surface-container text-on-surface-variant"}`}
		>
			{statusLabel(status)}
		</span>
	);
}

export function renderColoniaEnrollmentCell(
	e: ColoniaEnrollmentResponse,
	field: ColoniaEnrollmentSortField,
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
			return (
				<span className="font-medium">
					{t("common.currency.eurSymbol", { amount: e.amount.toFixed(2) })}
				</span>
			);
		case "status":
			return statusBadge(e.status);
		case "createdAt":
			return <span className="text-text-light">{formatDateTime(e.createdAt)}</span>;
	}
}
