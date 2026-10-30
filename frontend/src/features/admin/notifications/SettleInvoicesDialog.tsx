import { useEffect, useState } from "react";
import {
	fetchInvoicesToSettle,
	type InvoiceToSettle,
	settleCancelledEnrollment,
} from "@/api/adminNotifications";
import { apiErrorMessage } from "@/api/http";
import {
	type InvoiceChoices,
	InvoiceDecisionFields,
	initialInvoiceChoices,
	invoiceChoicesValid,
	toInvoiceAdjustments,
} from "@/components/form";
import { Button } from "@/components/ui";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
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
	const [invoices, setInvoices] = useState<InvoiceToSettle[] | null>(null);
	const [choices, setChoices] = useState<InvoiceChoices>({});
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchInvoicesToSettle(enrollmentId)
			.then((pending) => {
				setInvoices(pending);
				setChoices(initialInvoiceChoices(pending));
			})
			.catch(() => setError(t("admin.notifications.settle.error")));
	}, [enrollmentId]);

	const amountsValid = invoiceChoicesValid(choices);

	async function handleConfirm() {
		if (!invoices) return;
		setSaving(true);
		setError(null);
		try {
			await settleCancelledEnrollment(enrollmentId, toInvoiceAdjustments(invoices, choices));
			onSettled();
		} catch (err) {
			setError(apiErrorMessage(err, t("admin.notifications.settle.error")));
			setSaving(false);
		}
	}

	return (
		<Dialog
			open
			onClose={onClose}
			title={t("admin.notifications.settle.title", { name: athleteName })}
			maxWidth="max-w-lg"
		>
			<div className="space-y-4">
				<p className="text-sm text-text-light">
					{t("admin.notifications.settle.intro", { activity })}
				</p>
				{invoices === null && !error && (
					<p className="text-sm text-text-light">{t("admin.notifications.settle.loading")}</p>
				)}
				{invoices?.length === 0 && (
					<p className="text-sm text-text-light">{t("admin.notifications.settle.none")}</p>
				)}
				{invoices && invoices.length > 0 && (
					<InvoiceDecisionFields invoices={invoices} choices={choices} onChange={setChoices} />
				)}
				{error && (
					<p role="alert" className="text-sm text-status-danger-text">
						{error}
					</p>
				)}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onClose} disabled={saving}>
					{t("common.cancel")}
				</Button>
				<Button
					onClick={handleConfirm}
					loading={saving}
					loadingText={t("common.processing")}
					disabled={!invoices || invoices.length === 0 || !amountsValid}
				>
					{t("admin.notifications.settle.confirm")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
