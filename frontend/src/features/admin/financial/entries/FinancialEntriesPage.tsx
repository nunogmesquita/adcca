import { useEffect, useMemo, useState } from "react";
import {
	type CreateEntryRequest,
	createEntry,
	deleteEntry,
	type FinancialCategory,
	fetchCategories,
	updateEntry,
} from "@/api/financial";
import { uploadAttachment } from "@/api/paymentAttachments";
import { Alert } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useSeasonalAdminList } from "@/features/admin/shared/useSeasonalAdminList";
import { t } from "@/i18n";
import { EntryFormDialog } from "./EntryFormDialog";
import {
	buildEntriesConfig,
	type EntrySortField,
	INVOICE_ROW_PREFIX,
	type RegistryRow,
	renderEntryCell,
} from "./entries.config";
import { RegistryInvoiceDialog } from "./RegistryInvoiceDialog";

export function FinancialEntriesPage() {
	const [categories, setCategories] = useState<FinancialCategory[]>([]);
	const [categoriesLoading, setCategoriesLoading] = useState(true);

	useEffect(() => {
		fetchCategories()
			.then(setCategories)
			.catch(reportRequestFailure)
			.finally(() => setCategoriesLoading(false));
	}, []);

	const config = useMemo(() => buildEntriesConfig(categories), [categories]);

	const list = useSeasonalAdminList<RegistryRow, EntrySortField>(config, "registos");

	const [creating, setCreating] = useState(false);
	const [editingEntry, setEditingEntry] = useState<RegistryRow | null>(null);

	const [viewingInvoice, setViewingInvoice] = useState<RegistryRow | null>(null);

	const bulk = useBulkDelete({
		remove: deleteEntry,
		labelOf: (id) => list.items.find((e) => e.id === id)?.description ?? id,
		refresh: list.refresh,
	});
	const [attachFailure, setAttachFailure] = useState<string | null>(null);

	function setAttachmentCount(entryId: string, count: number) {
		list.setItems((prev) =>
			prev.map((e) => (e.id === entryId ? { ...e, attachmentCount: count } : e)),
		);
	}

	async function handleCreate(entry: CreateEntryRequest, files: File[]) {
		const created = await createEntry(entry);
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

	async function handleUpdate(id: string, { isRecurring: _, ...changes }: CreateEntryRequest) {
		const updated = await updateEntry(id, changes);
		list.setItems((prev) =>
			prev.map((e) =>
				e.id === updated.id ? { ...updated, attachmentCount: e.attachmentCount } : e,
			),
		);
	}

	async function handleDelete(id: string) {
		await deleteEntry(id);
		list.setItems((prev) => prev.filter((e) => e.id !== id));
		setEditingEntry(null);
	}

	return (
		<AdminListPage
			title={t("admin.financial.entries.title")}
			subtitle=""
			seasonSelector={<SeasonSelector season={list.season} />}
			createLabel={t("admin.financial.entries.create")}
			onCreate={() => setCreating(true)}
		>
			{attachFailure && <Alert className="mb-4">{attachFailure}</Alert>}
			<AdminListState list={list} emptyMessage={t("common.noResults")} waiting={categoriesLoading}>
				<AdminFilterBar list={list} />

				<AdminListTable
					list={list}
					renderCell={renderEntryCell}
					onRowClick={(e) => (e.invoice ? setViewingInvoice(e) : setEditingEntry(e))}
					exportTitle={t("admin.financial.entries.title")}
					entityLabel={t("common.entityRecords")}
					onBulkDelete={(ids) =>
						// Monthly fees are not deleted here, only the manual entries.
						bulk.onBulkDelete(new Set([...ids].filter((id) => !id.startsWith(INVOICE_ROW_PREFIX))))
					}
				/>
				{bulk.resultDialog}
			</AdminListState>

			{creating && (
				<EntryFormDialog
					onClose={() => setCreating(false)}
					onSave={handleCreate}
					categories={categories}
				/>
			)}
			{editingEntry && (
				<EntryFormDialog
					onClose={() => setEditingEntry(null)}
					onSave={(entry) => handleUpdate(editingEntry.id, entry)}
					categories={categories}
					entry={editingEntry}
					onDelete={() => handleDelete(editingEntry.id)}
					onAttachmentCount={setAttachmentCount}
				/>
			)}

			{viewingInvoice?.invoice && (
				<RegistryInvoiceDialog
					invoiceId={viewingInvoice.invoice.id}
					title={viewingInvoice.description}
					onClose={() => setViewingInvoice(null)}
					onPaid={(paid) =>
						list.setItems((prev) =>
							prev.map((e) =>
								e.invoice?.id === paid.id
									? { ...e, invoice: { ...e.invoice, status: paid.status } }
									: e,
							),
						)
					}
				/>
			)}
		</AdminListPage>
	);
}
