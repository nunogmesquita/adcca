import type { FinancialCategory, FinancialEntry } from "@/api/financial";
import { fetchEntries } from "@/api/financial";
import type { AdminListConfig } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { formatDate } from "@/utils/schoolYear";

export type EntrySortField = "date" | "category" | "description" | "amount";

export function buildEntriesConfig(
	categories: FinancialCategory[],
): AdminListConfig<FinancialEntry, EntrySortField> {
	return {
		fetchFn: () => fetchEntries(),
		columns: [
			{ key: "date", card: "meta", label: t("admin.financial.entries.date"), toggleable: false },
			{ key: "category", card: "subtitle", label: t("admin.financial.entries.category") },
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
				key: "invoice",
				label: t("components.attachments.filter"),
				placeholder: t("common.all"),
				options: [
					{ value: "without", label: t("components.attachments.withoutInvoice") },
					{ value: "with", label: t("components.attachments.withInvoice") },
				],
			},
		],
		matchesSearch: (e, q) => e.description.toLowerCase().includes(q),
		matchesFilter: (e, key, value) => {
			if (key === "type") return e.categoryType === value;
			if (key === "category") return e.categoryId === value;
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
				case "description":
					return e.description;
				case "amount":
					return e.amount.toFixed(2).padStart(12, "0");
			}
		},
		exportMapper: (e) => ({
			date: formatDate(e.date),
			category: e.categoryName,
			description: e.description,
			amount: money(e.amount),
		}),
	};
}

export function renderEntryCell(e: FinancialEntry, field: EntrySortField) {
	switch (field) {
		case "date":
			return (
				<span className="text-on-surface-variant">
					{formatDate(e.date)}
					{e.isRecurring && (
						<span className="ml-2 text-xs" title={t("admin.financial.entries.recurring")}>
							🔄
						</span>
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
		case "description":
			return (
				<span className="font-medium text-on-surface">
					{e.description}
					{e.attachmentCount > 0 && (
						<span className="ml-2 text-xs" title={t("components.attachments.attached")}>
							📎
						</span>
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
