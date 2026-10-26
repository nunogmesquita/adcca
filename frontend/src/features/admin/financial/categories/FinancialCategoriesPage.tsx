import { type ReactNode, useState } from "react";
import {
	createCategory,
	deleteCategory,
	type FinancialCategory,
	updateCategory,
} from "@/api/financial";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { t } from "@/i18n";
import { CategoryFormDialog } from "./CategoryFormDialog";
import { type CategorySortField, categoriesConfig, renderCategoryCell } from "./categories.config";

export function FinancialCategoriesPage() {
	const list = useAdminList<FinancialCategory, CategorySortField>(categoriesConfig);

	const [showCreateDialog, setShowCreateDialog] = useState(false);
	const [editingCategory, setEditingCategory] = useState<FinancialCategory | null>(null);

	const bulk = useBulkDelete({
		remove: deleteCategory,
		labelOf: (id) => list.items.find((c) => c.id === id)?.name ?? id,
		refresh: list.refresh,
	});

	async function handleCreate(name: string, type: "REVENUE" | "COST") {
		const created = await createCategory({ name, type });
		list.setItems((prev) => [...prev, created]);
	}

	async function handleUpdate(name: string, type: "REVENUE" | "COST") {
		if (!editingCategory) return;
		const updated = await updateCategory(editingCategory.id, { name, type });
		list.setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
	}

	let content: ReactNode;
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("common.noResults")} />;
	} else {
		content = (
			<>
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={categoriesConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={categoriesConfig.filters ?? []}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
					resultCount={list.filtered.length}
				/>

				<DataTable
					columns={categoriesConfig.columns}
					rows={list.sorted}
					renderCell={renderCategoryCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(c) => setEditingCategory(c)}
					exportTitle={t("admin.financial.categories.title")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.financial.categories.entityLabel")}
					totalCount={list.items.length}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</>
		);
	}

	return (
		<AdminListPage
			title={t("admin.financial.categories.title")}
			subtitle=""
			createLabel={t("admin.financial.categories.create")}
			onCreate={() => setShowCreateDialog(true)}
		>
			{content}

			<CategoryFormDialog
				open={showCreateDialog}
				onClose={() => setShowCreateDialog(false)}
				onSave={handleCreate}
			/>

			<CategoryFormDialog
				open={!!editingCategory}
				onClose={() => setEditingCategory(null)}
				onSave={handleUpdate}
				category={editingCategory}
			/>
		</AdminListPage>
	);
}
