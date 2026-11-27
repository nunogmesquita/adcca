import type { FinancialCategory, FinancialEntry } from "@/api/financial";
import { fetchEntries } from "@/api/financial";
import { fetchInvoices, type InvoiceListItem } from "@/api/invoices";
import { ICONS, Icon } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";
import type { AdminListConfig } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { formatDate, invoicePeriod } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import { inSeason } from "@/utils/seasonBounds";

export type EntrySortField = "date" | "category" | "status" | "description" | "amount";

/** A manual entry, or a monthly fee shown beside them: read-only, with its status. */
export type RegistryRow = FinancialEntry & {
	invoice?: { id: string; parentId: string; status: string };
};

/** What was issued to parents: drafts, cancelled and suspended invoices stay out. */
const SHOWN_INVOICE_STATUSES = new Set(["SENT", "PAID", "OVERDUE"]);

export const INVOICE_ROW_PREFIX = "invoice:";

/** A monthly fee as a revenue row, dated by the day it was sent. */
export function invoiceToRow(invoice: InvoiceListItem): RegistryRow {
	const sent = invoice.sentAt ?? invoice.createdAt;
	return {
		id: `${INVOICE_ROW_PREFIX}${invoice.id}`,
		categoryId: "",
		categoryName: invoice.feriasEdition
			? t("admin.financial.entries.ferias")
			: t("admin.financial.entries.monthlyFee"),
		categoryType: "REVENUE",
		description: t("admin.financial.entries.monthlyFeeOf", {
			month: invoicePeriod(invoice),
			parent: invoice.parentName,
		}),
		amount: invoice.netAmount,
		date: sent ? sent.slice(0, 10) : `${invoice.referenceMonth}-01`,
		isRecurring: false,
		recurrenceEnd: null,
		parentEntryId: null,
		coachId: null,
		createdAt: invoice.createdAt,
		attachmentCount: invoice.attachmentCount,
		invoice: { id: invoice.id, parentId: invoice.parentId, status: invoice.status },
	};
}

/** Manual entries and the monthly fees issued to parents, in one list. */
export async function fetchRegistryRows(): Promise<RegistryRow[]> {
	const [entries, invoices] = await Promise.all([fetchEntries(), fetchInvoices()]);
	return [
		...entries,
		...invoices.filter((i) => SHOWN_INVOICE_STATUSES.has(i.status)).map(invoiceToRow),
	];
}

export function buildEntriesConfig(
	categories: FinancialCategory[],
): AdminListConfig<RegistryRow, EntrySortField> {
	return {
		// A season here is its dates, 1 August to 31 July: entries and fees are dated, not seasonal.
		fetchFn: async (season) =>
			(await fetchRegistryRows()).filter((row) => !season || inSeason(row.date, season)),
		useSeasons: true,
		columns: [
			{ key: "date", card: "meta", label: t("admin.financial.entries.date"), toggleable: false },
			{ key: "category", card: "subtitle", label: t("admin.financial.entries.category") },
			{ key: "status", card: "meta", label: t("admin.financial.entries.status") },
			{ key: "description", card: "title", label: t("admin.financial.entries.description") },
			{ key: "amount", card: "amount", label: t("admin.financial.entries.amount") },
		],
		defaultSortField: "date",
		defaultSortDir: "desc",
		searchPlaceholder: `${t("admin.financial.entries.description")}...`,
		filters: [
			{
				key: "type",
				label: t("admin.financial.categories.type"),
				placeholder: t("common.all"),
				options: [
					{ value: "REVENUE", label: t("admin.financial.categories.revenue") },
					{ value: "COST", label: t("admin.financial.categories.cost") },
				],
			},
			{
				key: "category",
				label: t("admin.financial.entries.category"),
				placeholder: t("common.all"),
				options: categories.map((c) => ({ value: c.id, label: c.name })),
			},
			{
				key: "status",
				label: t("admin.financial.entries.status"),
				placeholder: t("common.all"),
				options: [
					{ value: "SENT", label: statusLabel("invoice", "SENT") },
					{ value: "PAID", label: statusLabel("invoice", "PAID") },
					{ value: "OVERDUE", label: statusLabel("invoice", "OVERDUE") },
					{ value: "MANUAL", label: t("admin.financial.entries.manual") },
				],
			},
			{
				key: "invoice",
				label: t("components.attachments.filter"),
				placeholder: t("common.all"),
				options: [
					{ value: "without", label: t("components.attachments.withoutInvoice") },
					{ value: "with", label: t("components.attachments.withInvoice") },
				],
			},
		],
		matchesSearch: (e, q) => matchesWords(q, e.description),
		matchesFilter: (e, key, value) => {
			if (key === "type") return e.categoryType === value;
			if (key === "category") return e.categoryId === value;
			if (key === "status") return value === "MANUAL" ? !e.invoice : e.invoice?.status === value;
			if (key === "invoice")
				return value === "with" ? e.attachmentCount > 0 : e.attachmentCount === 0;
			return true;
		},
		getSortValue: (e, field) => {
			switch (field) {
				case "date":
					return e.date;
				case "category":
					return e.categoryName;
				case "status":
					return e.invoice?.status ?? "";
				case "description":
					return e.description;
				case "amount":
					return e.amount.toFixed(2).padStart(12, "0");
			}
		},
		exportMapper: (e) => ({
			date: formatDate(e.date),
			category: e.categoryName,
			status: e.invoice ? statusLabel("invoice", e.invoice.status) : "",
			description: e.description,
			amount: money(e.amount),
		}),
	};
}

export function renderEntryCell(e: RegistryRow, field: EntrySortField) {
	switch (field) {
		case "date":
			return (
				<span className="text-on-surface-variant">
					{formatDate(e.date)}
					{e.isRecurring && (
						<Icon
							name={ICONS.recurring}
							size={16}
							label={t("admin.financial.entries.recurring")}
							className="ml-2 align-middle text-text-light"
						/>
					)}
				</span>
			);
		case "category":
			return e.categoryType === "REVENUE" ? (
				<span className="rounded bg-status-success-bg px-2 py-0.5 text-xs font-medium text-status-success-text">
					{e.categoryName}
				</span>
			) : (
				<span className="rounded bg-status-danger-bg px-2 py-0.5 text-xs font-medium text-status-danger-text">
					{e.categoryName}
				</span>
			);
		case "status":
			return e.invoice ? (
				<StatusBadge kind="invoice" status={e.invoice.status} />
			) : (
				<span className="text-text-light">—</span>
			);
		case "description":
			return (
				<span className="font-medium text-on-surface">
					{e.description}
					{e.attachmentCount > 0 && (
						<Icon
							name={ICONS.attachment}
							size={16}
							label={t("components.attachments.attached")}
							className="ml-2 align-middle text-text-light"
						/>
					)}
				</span>
			);
		case "amount":
			return (
				<span
					className={
						e.categoryType === "REVENUE" ? "text-status-success-text" : "text-status-danger-text"
					}
				>
					{e.categoryType === "COST" ? "-" : ""}
					{money(e.amount)}
				</span>
			);
	}
}
