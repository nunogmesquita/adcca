import { type ReactNode, useEffect, useMemo, useState } from "react";
import {
	createEntry,
	deleteEntry,
	type FinancialCategory,
	type FinancialEntry,
	fetchCategories,
	generateRecurring,
	updateEntry,
} from "@/api/financial";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { Button, EmptyState } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { EntryFormDialog } from "./EntryFormDialog";
import { buildEntriesConfig, type EntrySortField, renderEntryCell } from "./entries.config";

export function FinancialEntriesPage() {
	const [categories, setCategories] = useState<FinancialCategory[]>([]);
	const [categoriesLoading, setCategoriesLoading] = useState(true);

	useEffect(() => {
		fetchCategories()
			.then(setCategories)
			.catch(() => setCategories([]))
			.finally(() => setCategoriesLoading(false));
	}, []);

	const config = useMemo(() => buildEntriesConfig(categories), [categories]);

	const list = useAdminList<FinancialEntry, EntrySortField>(config);

	const [showCreateDialog, setShowCreateDialog] = useState(false);
	const [editingEntry, setEditingEntry] = useState<FinancialEntry | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<FinancialEntry | null>(null);
	const [generatingRecurring, setGeneratingRecurring] = useState(false);
	const [recurringMessage, setRecurringMessage] = useState<string | null>(null);

	async function handleCreate(data: {
		categoryId: string;
		description: string;
		amount: number;
		date: string;
		isRecurring: boolean;
		recurrenceEnd: string | null;
	}) {
		const created = await createEntry({
			categoryId: data.categoryId,
			description: data.description,
			amount: data.amount,
			date: data.date,
			isRecurring: data.isRecurring,
			recurrenceEnd: data.recurrenceEnd,
		});
		list.setItems((prev) => [created, ...prev]);
	}

	async function handleUpdate(data: {
		categoryId: string;
		description: string;
		amount: number;
		date: string;
		recurrenceEnd: string | null;
	}) {
		if (!editingEntry) return;
		const updated = await updateEntry(editingEntry.id, {
			categoryId: data.categoryId,
			description: data.description,
			amount: data.amount,
			date: data.date,
			recurrenceEnd: data.recurrenceEnd,
		});
		list.setItems((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
	}

	async function handleDelete() {
		if (!deleteTarget) return;
		await deleteEntry(deleteTarget.id);
		list.setItems((prev) => prev.filter((e) => e.id !== deleteTarget.id));
		setDeleteTarget(null);
	}

	async function handleGenerateRecurring() {
		setGeneratingRecurring(true);
		setRecurringMessage(null);
		try {
			const result = await generateRecurring();
			setRecurringMessage(
				t("admin.financial.entries.generated", { count: String(result.generated) }),
			);
			list.refresh();
		} catch {
			setRecurringMessage(t("common.errorGeneric", { action: "gerar" }));
		} finally {
			setGeneratingRecurring(false);
		}
	}

	const isLoading = categoriesLoading || list.loading;

	let content: ReactNode;
	if (isLoading) {
		content = <EmptyState message={t("common.loading")} />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("common.noResults")} />;
	} else {
		content = (
			<>
				<FilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={config.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
				>
					<FilterSelect
						label={t("admin.financial.categories.type")}
						value={list.filterValues.type ?? ""}
						onChange={(v) => list.setFilterValue("type", v)}
						options={config.filters?.[0]?.options ?? []}
						placeholder={t("common.all")}
					/>
					<FilterSelect
						label={t("admin.financial.entries.category")}
						value={list.filterValues.category ?? ""}
						onChange={(v) => list.setFilterValue("category", v)}
						options={config.filters?.[1]?.options ?? []}
						placeholder={t("common.all")}
					/>
				</FilterBar>

				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{list.filtered.length} de {list.items.length} registos
					</p>
				)}

				<DataTable
					columns={config.columns}
					rows={list.sorted}
					renderCell={renderEntryCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(e) => setEditingEntry(e)}
					exportTitle={t("admin.financial.entries.title")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.financial.entries.title")}
					onBulkDelete={(ids) => {
						const entry = list.items.find((e) => ids.has(e.id));
						if (entry) setDeleteTarget(entry);
					}}
				/>
			</>
		);
	}

	const generateButton = (
		<Button variant="outline" onClick={handleGenerateRecurring} disabled={generatingRecurring}>
			{generatingRecurring
				? t("common.processing")
				: t("admin.financial.entries.generateRecurring")}
		</Button>
	);

	return (
		<AdminListPage
			title={t("admin.financial.entries.title")}
			subtitle=""
			createLabel={t("admin.financial.entries.create")}
			onCreate={() => setShowCreateDialog(true)}
			actions={generateButton}
		>
			{recurringMessage && <p className="mb-4 text-sm text-green-700">{recurringMessage}</p>}
			{content}

			<EntryFormDialog
				open={showCreateDialog}
				onClose={() => setShowCreateDialog(false)}
				onSave={handleCreate}
				categories={categories}
			/>

			<EntryFormDialog
				open={!!editingEntry}
				onClose={() => setEditingEntry(null)}
				onSave={(data) => handleUpdate(data)}
				categories={categories}
				entry={editingEntry}
			/>

			{deleteTarget && (
				<ConfirmDialog
					open={true}
					title={t("common.delete")}
					message={
						deleteTarget.isRecurring && !deleteTarget.parentEntryId
							? t("admin.financial.entries.confirmDeleteRecurring")
							: t("admin.financial.entries.confirmDelete")
					}
					onConfirm={handleDelete}
					onCancel={() => setDeleteTarget(null)}
					confirmLabel={t("common.delete")}
					variant="danger"
				/>
			)}
		</AdminListPage>
	);
}
