import { type SubmitEvent, useEffect, useMemo, useState } from "react";
import type { FinancialCategory, FinancialEntry } from "@/api/financial";
import { DateInput } from "@/components/form/DateInput";
import { Button } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { selectableEntryCategories } from "./selectableEntryCategories";

interface EntryFormDialogProps {
	open: boolean;
	onClose: () => void;
	onSave: (data: {
		categoryId: string;
		description: string;
		amount: number;
		date: string;
		isRecurring: boolean;
		recurrenceEnd: string | null;
	}) => Promise<void>;
	categories: FinancialCategory[];
	entry?: FinancialEntry | null;
}

export function EntryFormDialog({
	open,
	onClose,
	onSave,
	categories,
	entry,
}: Readonly<EntryFormDialogProps>) {
	const isEditing = !!entry;

	const [categoryId, setCategoryId] = useState("");
	const selectable = useMemo(
		() => selectableEntryCategories(categories, entry?.categoryId),
		[categories, entry],
	);
	const [description, setDescription] = useState("");
	const [amount, setAmount] = useState("");
	const [date, setDate] = useState("");
	const [isRecurring, setIsRecurring] = useState(false);
	const [recurrenceEnd, setRecurrenceEnd] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset on dialog open
	useEffect(() => {
		if (entry) {
			setCategoryId(entry.categoryId);
			setDescription(entry.description);
			setAmount(String(entry.amount));
			setDate(entry.date);
			setIsRecurring(entry.isRecurring);
			setRecurrenceEnd(entry.recurrenceEnd ?? "");
		} else {
			setCategoryId(selectable[0]?.id ?? "");
			setDescription("");
			setAmount("");
			setDate(todayIso());
			setIsRecurring(false);
			setRecurrenceEnd("");
		}
		setError(null);
	}, [entry, open, selectable]);

	async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!description.trim() || !amount || !date || !categoryId) return;
		setSaving(true);
		setError(null);
		try {
			await onSave({
				categoryId,
				description: description.trim(),
				amount: Number.parseFloat(amount),
				date,
				isRecurring,
				recurrenceEnd: recurrenceEnd || null,
			});
			onClose();
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.save") }),
			);
		} finally {
			setSaving(false);
		}
	}

	return (
		<Dialog
			open={open}
			onClose={onClose}
			title={isEditing ? t("admin.financial.entries.edit") : t("admin.financial.entries.create")}
		>
			<form onSubmit={handleSubmit} className="space-y-4">
				<div>
					<label
						htmlFor="entry-category"
						className="block text-sm font-medium text-on-surface-variant"
					>
						{t("admin.financial.entries.category")}
					</label>
					<select
						id="entry-category"
						value={categoryId}
						onChange={(e) => setCategoryId(e.target.value)}
						className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
						required
					>
						{selectable.map((c) => (
							<option key={c.id} value={c.id}>
								{c.name} (
								{c.type === "REVENUE"
									? t("admin.financial.categories.revenue")
									: t("admin.financial.categories.cost")}
								)
							</option>
						))}
					</select>
				</div>

				<div>
					<label
						htmlFor="entry-description"
						className="block text-sm font-medium text-on-surface-variant"
					>
						{t("admin.financial.entries.description")}
					</label>
					<input
						id="entry-description"
						type="text"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
						autoFocus
						required
					/>
				</div>

				<div className="grid grid-cols-2 gap-3">
					<div>
						<label
							htmlFor="entry-amount"
							className="block text-sm font-medium text-on-surface-variant"
						>
							{t("admin.financial.entries.amount")} (€)
						</label>
						<input
							id="entry-amount"
							type="number"
							step="0.01"
							min="0.01"
							value={amount}
							onChange={(e) => setAmount(e.target.value)}
							className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
							required
						/>
					</div>
					<div>
						<label
							htmlFor="entry-date"
							className="block text-sm font-medium text-on-surface-variant"
						>
							{t("admin.financial.entries.date")}
						</label>
						<DateInput
							id="entry-date"
							value={date}
							onChange={(e) => setDate(e.target.value)}
							className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
							required
						/>
					</div>
				</div>

				{!isEditing && (
					<div className="flex items-center gap-3">
						<input
							id="entry-recurring"
							type="checkbox"
							checked={isRecurring}
							onChange={(e) => setIsRecurring(e.target.checked)}
							className="h-4 w-4 rounded border-border text-primary"
						/>
						<label htmlFor="entry-recurring" className="text-sm text-on-surface-variant">
							{t("admin.financial.entries.recurring")}
						</label>
					</div>
				)}

				{isRecurring && (
					<div>
						<label
							htmlFor="entry-recurrence-end"
							className="block text-sm font-medium text-on-surface-variant"
						>
							{t("admin.financial.entries.recurrenceEnd")} ({t("common.optional")})
						</label>
						<DateInput
							id="entry-recurrence-end"
							value={recurrenceEnd}
							onChange={(e) => setRecurrenceEnd(e.target.value)}
							className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
						/>
					</div>
				)}

				{error && <p className="text-sm text-primary">{error}</p>}

				<div className="flex justify-end gap-3 pt-2">
					<Button variant="outline" type="button" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button type="submit" disabled={saving || !description.trim() || !amount || !date}>
						{saving ? t("common.saving") : t("common.save")}
					</Button>
				</div>
			</form>
		</Dialog>
	);
}
