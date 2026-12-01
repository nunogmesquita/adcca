import { fetchFeriasEnrollmentsByEdition } from "@/api/adminFeriasDesportivas";
import type { FeriasDesportivasEnrollmentResponse } from "@/api/feriasDesportivas";
import { Badge } from "@/components/ui/Badge";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { campStatus, statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import { shortName } from "@/utils/shortName";
import type { AdminListConfig } from "../shared/useAdminList";

const PAYMENT_BADGE: Record<string, "green" | "amber" | "gray" | "red"> = {
	PAID: "green",
	PARTIAL: "amber",
	UNPAID: "amber",
	UNBILLED: "gray",
};

function paymentLabel(status: string): string {
	return t(
		`admin.feriasDesportivas.paymentStatus.${status}` as "admin.feriasDesportivas.paymentStatus.PAID",
	);
}

export type FeriasEnrollmentSortField =
	| "childName"
	| "childBirthDate"
	| "parentName"
	| "parentEmail"
	| "isAdccaAthlete"
	| "totalAmount"
	| "payment"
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
	{ key: "payment", label: t("admin.feriasDesportivas.columns.payment") },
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
			of: (e) => campStatus(e),
			column: "status",
			groups: [
				{
					key: "PENDING",
					label: statusLabel("camp", "PENDING"),
					tone: "warning",
				},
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
			summary: (enrollments) =>
				money(enrollments.reduce((sum, e) => sum + (e.totalAmount ?? 0), 0)),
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
					{ value: "PENDING", label: statusLabel("camp", "PENDING") },
					{ value: "WAITLISTED", label: statusLabel("camp", "WAITLISTED") },
					{ value: "INVOICED", label: statusLabel("camp", "INVOICED") },
					{ value: "CANCELLED", label: statusLabel("camp", "CANCELLED") },
				],
			},
			{
				key: "payment",
				label: t("admin.feriasDesportivas.filters.payment"),
				placeholder: t("admin.feriasDesportivas.filters.paymentAll"),
				options: [
					...(["UNPAID", "PARTIAL", "PAID", "UNBILLED"] as const).map((status) => ({
						value: status,
						label: t(`admin.feriasDesportivas.paymentStatus.${status}`),
					})),
					{ value: "REFUND", label: t("admin.feriasDesportivas.filters.refundPending") },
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
		matchesSearch: (e, q) => matchesWords(q, e.childName, e.parentName),
		matchesFilter: (e, key, value) => {
			switch (key) {
				case "status":
					return campStatus(e) === value;
				case "isAdccaAthlete":
					return value === "yes" ? e.isAdccaAthlete : !e.isAdccaAthlete;
				case "payment":
					return value === "REFUND" ? e.refundPending > 0 : e.paymentStatus === value;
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
				case "payment":
					return e.paymentStatus;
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
			isAdccaAthlete: e.isAdccaAthlete ? t("common.yes") : t("common.no"),
			selectedDays:
				(e.selectedDays ?? []).length > 0
					? t("admin.feriasDesportivas.daysCount", { count: String(e.selectedDays.length) })
					: "-",
			totalAmount: money(e.totalAmount),
			payment: paymentLabel(e.paymentStatus),
			status: statusLabel("camp", campStatus(e)),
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
			// First and last name in the table; the search still finds the middle names.
			return (
				<span className="font-medium text-on-surface" title={e.childName}>
					{shortName(e.childName)}
				</span>
			);
		case "childBirthDate":
			return <span className="text-text-light">{formatDate(e.childBirthDate)}</span>;
		case "parentName":
			return <span title={e.parentName}>{shortName(e.parentName)}</span>;
		case "parentEmail":
			return (
				<span className="block truncate text-text-light" title={e.parentEmail}>
					{e.parentEmail}
				</span>
			);
		case "isAdccaAthlete":
			return e.isAdccaAthlete ? (
				<Badge variant="green">{t("common.yes")}</Badge>
			) : (
				<Badge variant="gray">{t("common.no")}</Badge>
			);
		case "totalAmount":
			return <span className="font-medium">{money(e.totalAmount)}</span>;
		case "payment":
			return (
				<span className="flex flex-wrap gap-1">
					<Badge variant={PAYMENT_BADGE[e.paymentStatus] ?? "gray"}>
						{paymentLabel(e.paymentStatus)}
					</Badge>
					{e.refundPending > 0 && (
						<Badge variant="red">
							{t("admin.feriasDesportivas.refundBadge", { amount: money(e.refundPending) })}
						</Badge>
					)}
				</span>
			);
		case "status":
			return <StatusBadge kind="camp" status={campStatus(e)} />;
		case "createdAt":
			return <span className="text-text-light">{formatDateTime(e.createdAt)}</span>;
	}
}
