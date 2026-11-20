import type { FinancialCategory } from "@/api/financial";
import { fetchCategories } from "@/api/financial";
import type { AdminListConfig } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";

export type CategorySortField = "name" | "type";

export const categoriesConfig: AdminListConfig<FinancialCategory, CategorySortField> = {
	fetchFn: () => fetchCategories(),
	columns: [
		{ key: "name", label: t("admin.financial.categories.name"), toggleable: false },
		{ key: "type", card: "badge", label: t("admin.financial.categories.type") },
	],
	defaultSortField: "name",
	searchPlaceholder: `${t("admin.financial.categories.name")}...`,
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
	],
	matchesSearch: (c, q) => matchesWords(q, c.name),
	matchesFilter: (c, key, value) => {
		if (key === "type") return c.type === value;
		return true;
	},
	getSortValue: (c, field) => {
		switch (field) {
			case "name":
				return c.name;
			case "type":
				return c.type;
		}
	},
	exportMapper: (c) => ({
		name: c.name,
		type:
			c.type === "REVENUE"
				? t("admin.financial.categories.revenue")
				: t("admin.financial.categories.cost"),
	}),
};

export function renderCategoryCell(c: FinancialCategory, field: CategorySortField) {
	switch (field) {
		case "name":
			return (
				<span className="font-medium text-on-surface">
					{c.name}
					{c.systemKey && (
						<span className="ml-2 rounded bg-surface-container px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
							{t("admin.financial.categories.default")}
						</span>
					)}
				</span>
			);
		case "type":
			return c.type === "REVENUE" ? (
				<span className="rounded bg-status-success-bg px-2 py-0.5 text-xs font-medium text-status-success-text">
					{t("admin.financial.categories.revenue")}
				</span>
			) : (
				<span className="rounded bg-status-danger-bg px-2 py-0.5 text-xs font-medium text-status-danger-text">
					{t("admin.financial.categories.cost")}
				</span>
			);
	}
}
