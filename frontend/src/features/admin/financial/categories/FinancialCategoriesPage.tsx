import { type ReactNode, useState } from "react";
import {
	type FinancialCategory,
	createCategory,
	deleteCategory,
	updateCategory,
} from "@/api/financial";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { EmptyState } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { CategoryFormDialog } from "./CategoryFormDialog";
import {
	type CategorySortField,
	categoriesConfig,
	renderCategoryCell,
} from "./categories.config";

export function FinancialCategoriesPage() {
	const list = useAdminList<FinancialCategory, CategorySortField>(categoriesConfig);

	const [showCreateDialog, setShowCreateDialog] = useState(false);
	const [editingCategory, setEditingCategory] = useState<FinancialCategory | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<FinancialCategory | null>(null);
	const [deleteError, setDeleteError] = useState<string | null>(null);

	async function handleCreate(name: string, type: "REVENUE" | "COST") {
		const created = await createCategory({ name, type });
		list.setItems((prev) => [...prev, created]);
	}

	async function handleUpdate(name: string) {
		if (!editingCategory) return;
		const updated = await updateCategory(editingCategory.id, { name });
		list.setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
	}

	async function handleDelete() {
		if (!deleteTarget) return;
		setDeleteError(null);
		try {
			await deleteCategory(deleteTarget.id);
			list.setItems((prev) => prev.filter((c) => c.id !== deleteTarget.id));
			setDeleteTarget(null);
		} catch (err) {
			setDeleteError(
				err instanceof Error ? err.message : t("admin.financial.categories.errorHasEntries"),
			);
		}
	}

	let content: ReactNode;
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("common.noResults")} />;
	} else {
		content = (
			<>
				<FilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={categoriesConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
				>
					<FilterSelect
						label={t("admin.financial.categories.type")}
						value={list.filterValues.type ?? ""}
						onChange={(v) => list.setFilterValue("type", v)}
						options={categoriesConfig.filters?.[0]?.options ?? []}
						placeholder={t("common.all")}
					/>
				</FilterBar>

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
					entityLabel={t("admin.financial.categories.title")}
					onBulkDelete={(ids) => {
						for (const id of ids) {
							const cat = list.items.find((c) => c.id === id);
							if (cat) {
								setDeleteTarget(cat);
								break;
							}
						}
					}}
				/>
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
				onSave={(name) => handleUpdate(name)}
				category={editingCategory}
			/>

			{deleteTarget && (
				<ConfirmDialog
					open={true}
					title={t("common.delete")}
					message={
						deleteError || t("admin.financial.categories.confirmDelete")
					}
					onConfirm={handleDelete}
					onCancel={() => {
						setDeleteTarget(null);
						setDeleteError(null);
					}}
					confirmLabel={t("common.delete")}
					variant="danger"
				/>
			)}
		</AdminListPage>
	);
}
