import type { FinancialCategory, FinancialEntry } from "@/api/financial";
import { fetchEntries } from "@/api/financial";
import type { AdminListConfig } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";

export type EntrySortField = "date" | "category" | "description" | "amount";

export function buildEntriesConfig(
	categories: FinancialCategory[],
): AdminListConfig<FinancialEntry, EntrySortField> {
	return {
		fetchFn: () => fetchEntries(),
		columns: [
			{ key: "date", label: t("admin.financial.entries.date"), toggleable: false },
			{ key: "category", label: t("admin.financial.entries.category") },
			{ key: "description", label: t("admin.financial.entries.description") },
			{ key: "amount", label: t("admin.financial.entries.amount") },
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
		],
		matchesSearch: (e, q) => e.description.toLowerCase().includes(q),
		matchesFilter: (e, key, value) => {
			if (key === "type") return e.categoryType === value;
			if (key === "category") return e.categoryId === value;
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
			date: e.date,
			category: e.categoryName,
			description: e.description,
			amount: t("common.currency.eurSymbol", { amount: e.amount.toFixed(2) }),
		}),
	};
}

export function renderEntryCell(e: FinancialEntry, field: EntrySortField) {
	switch (field) {
		case "date":
			return (
				<span className="text-gray-700">
					{e.date}
					{e.isRecurring && (
						<span className="ml-2 text-xs" title={t("admin.financial.entries.recurring")}>
							🔄
						</span>
					)}
				</span>
			);
		case "category":
			return e.categoryType === "REVENUE" ? (
				<span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
					{e.categoryName}
				</span>
			) : (
				<span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
					{e.categoryName}
				</span>
			);
		case "description":
			return <span className="font-medium text-gray-800">{e.description}</span>;
		case "amount":
			return (
				<span className={e.categoryType === "REVENUE" ? "text-green-700" : "text-red-700"}>
					{e.categoryType === "COST" ? "-" : ""}
					{t("common.currency.eurSymbol", { amount: e.amount.toFixed(2) })}
				</span>
			);
	}
}
