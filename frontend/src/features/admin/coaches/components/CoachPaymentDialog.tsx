import { useState } from "react";
import { type CoachPayment, createCoachPayment, updateCoachPayment } from "@/api/coachPayments";
import { CheckboxField, Field } from "@/components/form";
import { FormDialog } from "@/components/ui";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";

interface CoachPaymentDialogProps {
	readonly coachId: string;
	/** The payment being changed, or null for a new one. */
	readonly payment: CoachPayment | null;
	readonly onSaved: () => void;
	readonly onClose: () => void;
}

/** One payment to a coach; a new one can repeat every month. */
export function CoachPaymentDialog({
	coachId,
	payment,
	onSaved,
	onClose,
}: CoachPaymentDialogProps) {
	const [description, setDescription] = useState(payment?.description ?? "");
	const [amount, setAmount] = useState(payment?.amount.toString() ?? "");
	const [date, setDate] = useState(payment?.date ?? todayIso());
	const [isRecurring, setIsRecurring] = useState(false);

	async function save() {
		const values = { description: description.trim(), amount: Number(amount), date };
		if (payment) await updateCoachPayment(coachId, payment.id, values);
		else await createCoachPayment(coachId, { ...values, isRecurring });
		onSaved();
	}

	return (
		<FormDialog
			title={t(payment ? "admin.coaches.payments.editTitle" : "admin.coaches.payments.addTitle")}
			submitDisabled={!description.trim()}
			onSubmit={save}
			onClose={onClose}
		>
			<Field
				label={t("admin.coaches.payments.descriptionLabel")}
				value={description}
				onChange={setDescription}
				placeholder={t("admin.coaches.payments.descriptionPlaceholder")}
				required
			/>
			<Field
				label={t("admin.coaches.payments.amountLabel")}
				type="number"
				step="0.01"
				min="0.01"
				value={amount}
				onChange={setAmount}
				placeholder={t("admin.coaches.payments.amountPlaceholder")}
				required
			/>
			<Field
				label={t("admin.coaches.payments.dateLabel")}
				type="date"
				value={date}
				onChange={setDate}
				required
			/>
			{!payment && (
				<CheckboxField
					label={t("admin.coaches.payments.recurringLabel")}
					checked={isRecurring}
					onChange={setIsRecurring}
					flush
				/>
			)}
		</FormDialog>
	);
}
