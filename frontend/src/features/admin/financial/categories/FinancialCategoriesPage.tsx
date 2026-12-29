import { useState } from "react";
import {
	createCategory,
	deleteCategory,
	type FinancialCategory,
	updateCategory,
} from "@/api/financial";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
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

	return (
		<AdminListPage
			title={t("admin.financial.categories.title")}
			subtitle=""
			createLabel={t("admin.financial.categories.create")}
			onCreate={() => setShowCreateDialog(true)}
		>
			<AdminListState list={list} emptyMessage={t("common.noResults")}>
				<AdminFilterBar list={list} />

				<AdminListTable
					list={list}
					renderCell={renderCategoryCell}
					onRowClick={(c) => setEditingCategory(c)}
					exportTitle={t("admin.financial.categories.title")}
					entityLabel={t("admin.financial.categories.entityLabel")}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</AdminListState>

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
