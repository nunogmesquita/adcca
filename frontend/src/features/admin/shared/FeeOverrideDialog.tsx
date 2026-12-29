import { useState } from "react";
import { Field, TextAreaField } from "@/components/form";
import { Button, FormDialog } from "@/components/ui";
import { t } from "@/i18n";

interface FeeOverrideDialogProps {
	readonly title: string;
	readonly currentAmount: number | null;
	readonly currentNote: string | null;
	/** Fixes the fee, or lets it be worked out again (null). A rejection is shown in the dialog. */
	readonly onSave: (fee: { amount: number; note?: string } | null) => Promise<void>;
	readonly onClose: () => void;
}

/** Fixes a monthly fee at an amount, whatever the discounts say, with the reason why. */
export function FeeOverrideDialog({
	title,
	currentAmount,
	currentNote,
	onSave,
	onClose,
}: FeeOverrideDialogProps) {
	const [amount, setAmount] = useState(currentAmount?.toString() ?? "");
	const [note, setNote] = useState(currentNote ?? "");

	return (
		<FormDialog
			title={title}
			maxWidth="max-w-md"
			submitLabel={t("common.confirm")}
			noValidate
			check={() =>
				amount !== "" && Number(amount) >= 0 ? null : t("admin.shared.feeOverride.amountError")
			}
			onSubmit={() => onSave({ amount: Number(amount), note: note || undefined })}
			onClose={onClose}
			footerStart={
				currentAmount !== null &&
				((run) => (
					<Button variant="danger" onClick={() => run(() => onSave(null))}>
						{t("admin.shared.feeOverride.removeOverride")}
					</Button>
				))
			}
		>
			<Field
				label={t("admin.shared.feeOverride.amountLabel")}
				type="number"
				min="0"
				step="0.01"
				value={amount}
				onChange={setAmount}
				placeholder={t("admin.shared.feeOverride.amountPlaceholder")}
			/>
			<TextAreaField
				label={t("admin.shared.feeOverride.noteLabel")}
				value={note}
				onChange={setNote}
				placeholder={t("admin.shared.feeOverride.notePlaceholder")}
				maxLength={500}
			/>
		</FormDialog>
	);
}
