import { useCallback, useState } from "react";
import type { CreateEntryRequest, FinancialCategory, FinancialEntry } from "@/api/financial";
import { MAX_ATTACHMENTS } from "@/api/paymentAttachments";
import { AttachmentList, CheckboxField, Field, SelectField } from "@/components/form";
import { Button, ConfirmDialog, FormDialog } from "@/components/ui";
import { useAttachments } from "@/features/admin/shared/useAttachments";
import { useQuestion } from "@/hooks/useQuestion";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { selectableEntryCategories } from "./selectableEntryCategories";

interface EntryFormDialogProps {
	onClose: () => void;
	/** [files] are the invoice files picked while creating; an existing entry manages its own. */
	onSave: (entry: CreateEntryRequest, files: File[]) => Promise<void>;
	/** Called with the new file count whenever an existing entry's invoice files change. */
	onAttachmentCount?: (entryId: string, count: number) => void;
	categories: FinancialCategory[];
	/** The entry being changed; without it, a new one. */
	entry?: FinancialEntry;
	/** Offers a delete button; only makes sense for an entry that already exists. */
	onDelete?: () => Promise<void>;
}

function deleteMessage(entry: FinancialEntry): string {
	const params = { description: entry.description };
	const isTemplate = entry.isRecurring && entry.parentEntryId === null;
	if (isTemplate && entry.coachId) {
		return t("admin.financial.entries.deleteConfirmCoachFee", params);
	}
	if (isTemplate) return t("admin.financial.entries.deleteConfirmRecurring", params);
	if (entry.parentEntryId !== null) return t("admin.financial.entries.deleteConfirmCopy", params);
	return t("admin.financial.entries.deleteConfirm", params);
}

export function EntryFormDialog({
	onClose,
	onSave,
	categories,
	entry,
	onDelete,
	onAttachmentCount,
}: Readonly<EntryFormDialogProps>) {
	const selectable = selectableEntryCategories(categories, entry?.categoryId);
	const [pickedCategory, setPickedCategory] = useState(entry?.categoryId);
	const categoryId = pickedCategory ?? selectable[0]?.id ?? "";
	const [description, setDescription] = useState(entry?.description ?? "");
	const [amount, setAmount] = useState(entry?.amount.toString() ?? "");
	const [date, setDate] = useState(entry?.date ?? todayIso());
	const [isRecurring, setIsRecurring] = useState(entry?.isRecurring ?? false);
	const [recurrenceEnd, setRecurrenceEnd] = useState(entry?.recurrenceEnd ?? "");
	const [stagedFiles, setStagedFiles] = useState<File[]>([]);
	const deletion = useQuestion<FinancialEntry>();
	const attachments = useAttachments(
		"entry",
		entry?.id ?? null,
		useCallback(
			(count: number) => entry && onAttachmentCount?.(entry.id, count),
			[entry, onAttachmentCount],
		),
	);

	async function save() {
		await onSave(
			{
				categoryId,
				description: description.trim(),
				amount: Number.parseFloat(amount),
				date,
				isRecurring,
				recurrenceEnd: recurrenceEnd || null,
			},
			stagedFiles,
		);
		onClose();
	}

	return (
		<>
			<FormDialog
				title={t(entry ? "admin.financial.entries.edit" : "admin.financial.entries.create")}
				submitDisabled={!description.trim() || !categoryId}
				onSubmit={save}
				onClose={onClose}
				footerStart={
					entry &&
					onDelete &&
					((run) => (
						<Button
							variant="danger"
							onClick={() => run(async () => (await deletion.ask(entry)) && onDelete())}
						>
							{t("common.delete")}
						</Button>
					))
				}
			>
				<SelectField
					label={t("admin.financial.entries.category")}
					value={categoryId}
					options={selectable.map((c) => ({
						value: c.id,
						label: `${c.name} (${t(
							c.type === "REVENUE"
								? "admin.financial.categories.revenue"
								: "admin.financial.categories.cost",
						)})`,
					}))}
					onChange={setPickedCategory}
					required
				/>
				<Field
					label={t("admin.financial.entries.description")}
					value={description}
					onChange={setDescription}
					required
				/>
				<div className="grid grid-cols-2 gap-3">
					<Field
						label={`${t("admin.financial.entries.amount")} (€)`}
						type="number"
						step="0.01"
						min="0.01"
						value={amount}
						onChange={setAmount}
						required
					/>
					<Field
						label={t("admin.financial.entries.date")}
						type="date"
						value={date}
						onChange={setDate}
						required
					/>
				</div>
				{!entry && (
					<CheckboxField
						label={t("admin.financial.entries.recurring")}
						checked={isRecurring}
						onChange={setIsRecurring}
						flush
					/>
				)}
				{isRecurring && (
					<Field
						label={`${t("admin.financial.entries.recurrenceEnd")} (${t("common.optional")})`}
						type="date"
						value={recurrenceEnd}
						onChange={setRecurrenceEnd}
					/>
				)}

				{entry ? (
					<AttachmentList
						items={attachments.files.map((f) => ({
							id: f.id,
							name: f.fileName,
							href: f.downloadUrl,
						}))}
						max={MAX_ATTACHMENTS}
						busy={attachments.busy}
						error={attachments.error}
						onAdd={attachments.add}
						onRemove={attachments.remove}
					/>
				) : (
					<AttachmentList
						items={stagedFiles.map((f, index) => ({ id: String(index), name: f.name }))}
						max={MAX_ATTACHMENTS}
						onAdd={(file) => setStagedFiles((prev) => [...prev, file])}
						onRemove={(id) => setStagedFiles((prev) => prev.filter((_, i) => String(i) !== id))}
					/>
				)}
			</FormDialog>
			{deletion.asked && (
				<ConfirmDialog
					open
					title={t("admin.financial.entries.deleteTitle")}
					message={deleteMessage(deletion.asked)}
					confirmLabel={t("common.delete")}
					onConfirm={() => deletion.answer(true)}
					onCancel={() => deletion.answer(false)}
				/>
			)}
		</>
	);
}
