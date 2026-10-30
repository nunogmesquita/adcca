import { fetchFeriasEnrollmentsByEdition } from "@/api/adminFeriasDesportivas";
import type { FeriasDesportivasEnrollmentResponse } from "@/api/feriasDesportivas";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/schoolYear";
import { EnrollmentStatusBadge } from "../shared/EnrollmentStatusBadge";
import { statusLabel } from "../shared/statusLabel";
import type { AdminListConfig } from "../shared/useAdminList";

export type FeriasEnrollmentSortField =
	| "childName"
	| "childBirthDate"
	| "parentName"
	| "parentEmail"
	| "isAdccaAthlete"
	| "totalAmount"
	| "status"
	| "createdAt";

export const FERIAS_ENROLLMENT_COLUMNS: AdminListConfig<
	FeriasDesportivasEnrollmentResponse,
	FeriasEnrollmentSortField
>["columns"] = [
	{ key: "childName", label: t("admin.feriasDesportivas.columns.childName"), toggleable: false },
	{
		key: "childBirthDate",
		priority: "low",
		label: t("admin.feriasDesportivas.columns.childBirthDate"),
	},
	{ key: "parentName", card: "subtitle", label: t("admin.feriasDesportivas.columns.parentName") },
	{
		key: "parentEmail",
		label: t("admin.feriasDesportivas.columns.parentEmail"),
		defaultVisible: false,
	},
	{
		key: "isAdccaAthlete",
		priority: "low",
		label: t("admin.feriasDesportivas.columns.isAdccaAthlete"),
	},
	{ key: "totalAmount", card: "amount", label: t("admin.feriasDesportivas.columns.totalAmount") },
	{ key: "status", card: "badge", label: t("admin.feriasDesportivas.columns.status") },
	{ key: "createdAt", card: "hidden", label: t("admin.feriasDesportivas.columns.createdAt") },
];

export function createFeriasEnrollmentsConfig(
	editionId: string | null,
): AdminListConfig<FeriasDesportivasEnrollmentResponse, FeriasEnrollmentSortField> {
	return {
		fetchFn: async () => {
			if (!editionId) return [];
			return fetchFeriasEnrollmentsByEdition(editionId);
		},
		columns: FERIAS_ENROLLMENT_COLUMNS,
		grouping: {
			of: (e) => e.status,
			column: "status",
			groups: [
				{
					key: "PENDING",
					label: t("admin.feriasDesportivas.filters.statusPending"),
					tone: "warning",
				},
				{
					key: "INVOICED",
					label: t("admin.feriasDesportivas.filters.statusInvoiced"),
					tone: "success",
					collapsed: true,
				},
				{
					key: "CANCELLED",
					label: t("admin.feriasDesportivas.filters.statusCancelled"),
					tone: "neutral",
					collapsed: true,
				},
			],
			summary: (enrollments) =>
				t("common.currency.eur", {
					amount: enrollments.reduce((sum, e) => sum + (e.totalAmount ?? 0), 0).toFixed(2),
				}),
		},
		defaultSortField: "createdAt",
		defaultSortDir: "desc",
		searchPlaceholder: t("admin.feriasDesportivas.searchPlaceholder"),
		useSeasons: false,
		filters: [
			{
				key: "status",
				label: t("admin.feriasDesportivas.filters.status"),
				placeholder: t("admin.feriasDesportivas.filters.statusAll"),
				options: [
					{ value: "PENDING", label: t("admin.feriasDesportivas.filters.statusPending") },
					{ value: "INVOICED", label: t("admin.feriasDesportivas.filters.statusInvoiced") },
					{ value: "CANCELLED", label: t("admin.feriasDesportivas.filters.statusCancelled") },
				],
			},
			{
				key: "isAdccaAthlete",
				label: t("admin.feriasDesportivas.filters.isAdccaAthlete"),
				placeholder: t("admin.feriasDesportivas.filters.isAdccaAthleteAll"),
				options: [
					{ value: "yes", label: t("common.yes") },
					{ value: "no", label: t("common.no") },
				],
			},
		],
		matchesSearch: (e, q) =>
			e.childName.toLowerCase().includes(q) || e.parentName.toLowerCase().includes(q),
		matchesFilter: (e, key, value) => {
			switch (key) {
				case "status":
					return e.status === value;
				case "isAdccaAthlete":
					return value === "yes" ? e.isAdccaAthlete : !e.isAdccaAthlete;
				default:
					return true;
			}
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
				case "isAdccaAthlete":
					return e.isAdccaAthlete ? "1" : "0";
				case "totalAmount":
					return String(e.totalAmount).padStart(8, "0");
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
			isAdccaAthlete: e.isAdccaAthlete ? t("common.yes") : t("common.no"),
			selectedDays:
				(e.selectedDays ?? []).length > 0
					? t("admin.feriasDesportivas.daysCount", { count: String(e.selectedDays.length) })
					: "-",
			totalAmount: t("common.currency.eur", { amount: e.totalAmount.toFixed(2) }),
			status: statusLabel(e.status),
			createdAt: formatDateTime(e.createdAt),
		}),
	};
}

export function renderFeriasEnrollmentCell(
	e: FeriasDesportivasEnrollmentResponse,
	field: FeriasEnrollmentSortField,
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
		case "isAdccaAthlete":
			return e.isAdccaAthlete ? (
				<span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
					{t("common.yes")}
				</span>
			) : (
				<span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
					{t("common.no")}
				</span>
			);
		case "totalAmount":
			return (
				<span className="font-medium">
					{t("common.currency.eurSymbol", { amount: e.totalAmount.toFixed(2) })}
				</span>
			);
		case "status":
			return <EnrollmentStatusBadge status={e.status} />;
		case "createdAt":
			return <span className="text-text-light">{formatDateTime(e.createdAt)}</span>;
	}
}
