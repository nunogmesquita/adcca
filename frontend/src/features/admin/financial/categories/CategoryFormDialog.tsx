import { useState } from "react";
import type { FinancialCategory } from "@/api/financial";
import { Field, SelectField } from "@/components/form";
import { FormDialog } from "@/components/ui";
import { t } from "@/i18n";

type CategoryType = FinancialCategory["type"];

interface CategoryFormDialogProps {
	/** The category being changed; without it, a new one. */
	readonly category?: FinancialCategory;
	readonly onSave: (name: string, type: CategoryType) => Promise<void>;
	readonly onClose: () => void;
}

/** A category's name and whether it is money in or out; the system's own keep their type. */
export function CategoryFormDialog({ category, onSave, onClose }: CategoryFormDialogProps) {
	const [name, setName] = useState(category?.name ?? "");
	const [type, setType] = useState<CategoryType>(category?.type ?? "REVENUE");

	return (
		<FormDialog
			title={t(category ? "admin.financial.categories.edit" : "admin.financial.categories.create")}
			submitDisabled={!name.trim()}
			onSubmit={async () => {
				await onSave(name.trim(), type);
				onClose();
			}}
			onClose={onClose}
		>
			<Field
				label={t("admin.financial.categories.name")}
				value={name}
				onChange={setName}
				required
			/>
			<div>
				<SelectField
					label={t("admin.financial.categories.type")}
					value={type}
					options={[
						{ value: "REVENUE", label: t("admin.financial.categories.revenue") },
						{ value: "COST", label: t("admin.financial.categories.cost") },
					]}
					onChange={(next) => setType(next as CategoryType)}
					disabled={Boolean(category?.systemKey)}
				/>
				{category?.systemKey && (
					<p className="mt-1 text-xs text-on-surface-variant">
						{t("admin.financial.categories.systemTypeLocked")}
					</p>
				)}
				{category && type !== category.type && (
					<p className="mt-1 text-xs text-on-surface-variant">
						{t("admin.financial.categories.typeChangeHint")}
					</p>
				)}
			</div>
		</FormDialog>
	);
}
