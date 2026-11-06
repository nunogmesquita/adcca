import { type SubmitEvent, useEffect, useState } from "react";
import type { FinancialCategory } from "@/api/financial";
import { Button } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface CategoryFormDialogProps {
	open: boolean;
	onClose: () => void;
	onSave: (name: string, type: "REVENUE" | "COST") => Promise<void>;
	category?: FinancialCategory | null;
}

export function CategoryFormDialog({
	open,
	onClose,
	onSave,
	category,
}: Readonly<CategoryFormDialogProps>) {
	const [name, setName] = useState("");
	const [type, setType] = useState<"REVENUE" | "COST">("REVENUE");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const isEditing = !!category;
	const typeLocked = !!category?.systemKey;
	const typeChanged = isEditing && type !== category.type;

	// biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset on dialog open
	useEffect(() => {
		if (category) {
			setName(category.name);
			setType(category.type);
		} else {
			setName("");
			setType("REVENUE");
		}
		setError(null);
	}, [category, open]);

	async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!name.trim()) return;
		setSaving(true);
		setError(null);
		try {
			await onSave(name.trim(), type);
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
			title={
				isEditing ? t("admin.financial.categories.edit") : t("admin.financial.categories.create")
			}
		>
			<form onSubmit={handleSubmit} className="space-y-4">
				<div>
					<label
						htmlFor="category-name"
						className="block text-sm font-medium text-on-surface-variant"
					>
						{t("admin.financial.categories.name")}
					</label>
					<input
						id="category-name"
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-on-surface focus:outline-none"
						autoFocus
						required
					/>
				</div>

				<div>
					<label
						htmlFor="category-type"
						className="block text-sm font-medium text-on-surface-variant"
					>
						{t("admin.financial.categories.type")}
					</label>
					<select
						id="category-type"
						value={type}
						onChange={(e) => setType(e.target.value as "REVENUE" | "COST")}
						disabled={typeLocked}
						className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-on-surface focus:outline-none disabled:opacity-60"
					>
						<option value="REVENUE">{t("admin.financial.categories.revenue")}</option>
						<option value="COST">{t("admin.financial.categories.cost")}</option>
					</select>
					{typeLocked && (
						<p className="mt-1 text-xs text-on-surface-variant">
							{t("admin.financial.categories.systemTypeLocked")}
						</p>
					)}
					{typeChanged && (
						<p className="mt-1 text-xs text-on-surface-variant">
							{t("admin.financial.categories.typeChangeHint")}
						</p>
					)}
				</div>

				{error && <p className="text-sm text-primary">{error}</p>}

				<div className="flex justify-end gap-3 pt-2">
					<Button variant="outline" type="button" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button type="submit" disabled={saving || !name.trim()}>
						{saving ? t("common.saving") : t("common.save")}
					</Button>
				</div>
			</form>
		</Dialog>
	);
}
