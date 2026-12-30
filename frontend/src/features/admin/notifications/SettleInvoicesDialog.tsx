import { useState } from "react";
import { fetchInvoicesToSettle, settleCancelledEnrollment } from "@/api/adminNotifications";
import {
	type InvoiceChoices,
	InvoiceDecisionFields,
	initialInvoiceChoices,
	invoiceChoicesValid,
	toInvoiceAdjustments,
} from "@/components/form";
import { FormDialog, LoadError, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";

interface SettleInvoicesDialogProps {
	enrollmentId: string;
	athleteName: string;
	activity: string;
	onClose: () => void;
	onSettled: () => void;
}

/**
 * For a cancelled enrollment, what to do with each already-issued invoice that still carries its
 * charges: keep it, take the enrollment off it, change its value, or (when paid) credit the parent.
 */
export function SettleInvoicesDialog({
	enrollmentId,
	athleteName,
	activity,
	onClose,
	onSettled,
}: Readonly<SettleInvoicesDialogProps>) {
	const {
		data: invoices,
		status,
		reload,
	} = useAsync(() => fetchInvoicesToSettle(enrollmentId), [enrollmentId]);
	const [changed, setChanged] = useState<InvoiceChoices | null>(null);
	const choices = changed ?? initialInvoiceChoices(invoices ?? []);

	return (
		<FormDialog
			title={t("admin.notifications.settle.title", { name: athleteName })}
			submitLabel={t("admin.notifications.settle.confirm")}
			submittingLabel={t("common.processing")}
			submitDisabled={!invoices?.length || !invoiceChoicesValid(choices)}
			onSubmit={async () => {
				await settleCancelledEnrollment(
					enrollmentId,
					toInvoiceAdjustments(invoices ?? [], choices),
				);
				onSettled();
			}}
			onClose={onClose}
		>
			<p className="text-sm text-text-light">
				{t("admin.notifications.settle.intro", { activity })}
			</p>
			{status === "loading" && <LoadingState />}
			{status === "error" && <LoadError message={t("common.loadError")} onRetry={reload} />}
			{invoices?.length === 0 && (
				<p className="text-sm text-text-light">{t("admin.notifications.settle.none")}</p>
			)}
			{invoices && invoices.length > 0 && (
				<InvoiceDecisionFields invoices={invoices} choices={choices} onChange={setChanged} />
			)}
		</FormDialog>
	);
}
