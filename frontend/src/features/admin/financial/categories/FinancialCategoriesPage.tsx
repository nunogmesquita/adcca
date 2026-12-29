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

	const [editing, setEditing] = useState<FinancialCategory | "new" | null>(null);

	const bulk = useBulkDelete({
		remove: deleteCategory,
		labelOf: (id) => list.items.find((c) => c.id === id)?.name ?? id,
		refresh: list.refresh,
	});

	async function save(name: string, type: FinancialCategory["type"]) {
		if (editing === "new") {
			const created = await createCategory({ name, type });
			list.setItems((prev) => [...prev, created]);
		} else if (editing) {
			const updated = await updateCategory(editing.id, { name, type });
			list.setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
		}
	}

	return (
		<AdminListPage
			title={t("admin.financial.categories.title")}
			subtitle=""
			createLabel={t("admin.financial.categories.create")}
			onCreate={() => setEditing("new")}
		>
			<AdminListState list={list} emptyMessage={t("common.noResults")}>
				<AdminFilterBar list={list} />

				<AdminListTable
					list={list}
					renderCell={renderCategoryCell}
					onRowClick={setEditing}
					exportTitle={t("admin.financial.categories.title")}
					entityLabel={t("admin.financial.categories.entityLabel")}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</AdminListState>

			{editing && (
				<CategoryFormDialog
					category={editing === "new" ? undefined : editing}
					onSave={save}
					onClose={() => setEditing(null)}
				/>
			)}
		</AdminListPage>
	);
}
