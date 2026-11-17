import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
	createEntry,
	deleteEntry,
	type FinancialCategory,
	fetchCategories,
	generateRecurring,
	updateEntry,
} from "@/api/financial";
import { apiErrorMessage } from "@/api/http";
import { uploadAttachment } from "@/api/paymentAttachments";
import { fetchSeasons, type Season } from "@/api/seasons";
import { DataTable } from "@/components/table/DataTable";
import { Alert, Button, EmptyState, LoadingState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { t } from "@/i18n";
import { EntryFormDialog } from "./EntryFormDialog";
import {
	buildEntriesConfig,
	type EntrySortField,
	INVOICE_ROW_PREFIX,
	type RegistryRow,
	renderEntryCell,
} from "./entries.config";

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

	const list = useAdminList<RegistryRow, EntrySortField>(config);
	const [seasons, setSeasons] = useState<Season[]>([]);

	// Starts on the active season; the selector shows another season's dates.
	useEffect(() => {
		fetchSeasons()
			.then((data) => {
				setSeasons(data);
				const active = data.find((s) => s.active);
				if (active) list.setSelectedSeason(active.name);
			})
			.catch(() => setSeasons([]));
	}, [list.setSelectedSeason]);
	const navigate = useNavigate();

	const [showCreateDialog, setShowCreateDialog] = useState(false);
	const [editingEntry, setEditingEntry] = useState<RegistryRow | null>(null);

	const bulk = useBulkDelete({
		remove: deleteEntry,
		labelOf: (id) => list.items.find((e) => e.id === id)?.description ?? id,
		refresh: list.refresh,
	});
	const [generatingRecurring, setGeneratingRecurring] = useState(false);
	const [recurringMessage, setRecurringMessage] = useState<string | null>(null);
	const [attachFailure, setAttachFailure] = useState<string | null>(null);

	function setAttachmentCount(entryId: string, count: number) {
		list.setItems((prev) =>
			prev.map((e) => (e.id === entryId ? { ...e, attachmentCount: count } : e)),
		);
	}

	async function handleCreate(
		data: {
			categoryId: string;
			description: string;
			amount: number;
			date: string;
			isRecurring: boolean;
			recurrenceEnd: string | null;
		},
		files: File[],
	) {
		const created = await createEntry({
			categoryId: data.categoryId,
			description: data.description,
			amount: data.amount,
			date: data.date,
			isRecurring: data.isRecurring,
			recurrenceEnd: data.recurrenceEnd,
		});
		// The entry exists now, so a file that fails to send must not make the dialog save it again.
		const failed: string[] = [];
		for (const file of files) {
			try {
				await uploadAttachment("entry", created.id, file);
			} catch {
				failed.push(file.name);
			}
		}
		setAttachFailure(
			failed.length > 0
				? t("admin.financial.entries.attachFailed", { names: failed.join(", ") })
				: null,
		);
		list.setItems((prev) => [
			{ ...created, attachmentCount: files.length - failed.length },
			...prev,
		]);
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
		list.setItems((prev) =>
			prev.map((e) =>
				e.id === updated.id ? { ...updated, attachmentCount: e.attachmentCount } : e,
			),
		);
	}

	async function handleDelete() {
		if (!editingEntry) return;
		await deleteEntry(editingEntry.id);
		list.setItems((prev) => prev.filter((e) => e.id !== editingEntry.id));
		setEditingEntry(null);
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
		} catch (err) {
			setRecurringMessage(
				apiErrorMessage(
					err,
					t("common.errorGeneric", { action: t("common.errorActions.generate") }),
				),
			);
		} finally {
			setGeneratingRecurring(false);
		}
	}

	const isLoading = categoriesLoading || list.loading;

	let content: ReactNode;
	if (isLoading) {
		content = <LoadingState />;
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
					searchPlaceholder={config.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={config.filters ?? []}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
					resultCount={list.filtered.length}
				/>

				<DataTable
					columns={config.columns}
					rows={list.sorted}
					renderCell={renderEntryCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(e) =>
						e.invoice
							? navigate(`/admin/encarregados-educacao/${e.invoice.parentId}`)
							: setEditingEntry(e)
					}
					exportTitle={t("admin.financial.entries.title")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("common.entityRecords")}
					totalCount={list.items.length}
					onBulkDelete={(ids) =>
						// Monthly fees are not deleted here, only the manual entries.
						bulk.onBulkDelete(new Set([...ids].filter((id) => !id.startsWith(INVOICE_ROW_PREFIX))))
					}
				/>
				{bulk.resultDialog}
			</>
		);
	}

	const generateButton = (
		<Button
			variant="outline"
			onClick={handleGenerateRecurring}
			disabled={generatingRecurring}
			title={t("admin.financial.entries.generateRecurringHint")}
		>
			{generatingRecurring
				? t("common.processing")
				: t("admin.financial.entries.generateRecurring")}
		</Button>
	);

	return (
		<AdminListPage
			title={t("admin.financial.entries.title")}
			subtitle=""
			seasonSelector={
				<SeasonSelector
					seasons={seasons}
					selected={list.selectedSeason}
					onSelect={list.setSelectedSeason}
				/>
			}
			createLabel={t("admin.financial.entries.create")}
			onCreate={() => setShowCreateDialog(true)}
			actions={generateButton}
			menuActions={[
				{
					key: "recurring",
					label: generatingRecurring
						? t("common.processing")
						: t("admin.financial.entries.generateRecurring"),
					icon: "event_repeat",
					disabled: generatingRecurring,
					onSelect: handleGenerateRecurring,
				},
			]}
		>
			{recurringMessage && (
				<p className="mb-4 text-sm text-status-success-text">{recurringMessage}</p>
			)}
			{attachFailure && <Alert className="mb-4">{attachFailure}</Alert>}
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
				onDelete={handleDelete}
				onAttachmentCount={setAttachmentCount}
			/>
		</AdminListPage>
	);
}
