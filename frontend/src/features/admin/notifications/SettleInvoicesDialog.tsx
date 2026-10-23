import { useEffect, useState } from "react";
import {
	fetchInvoicesToSettle,
	type InvoiceAdjustment,
	type InvoiceAdjustmentAction,
	type InvoiceToSettle,
	settleCancelledEnrollment,
} from "@/api/adminNotifications";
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

interface Choice {
	action: InvoiceAdjustmentAction;
	amount: string;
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
	const [choices, setChoices] = useState<Record<string, Choice>>({});
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchInvoicesToSettle(enrollmentId)
			.then((pending) => {
				setInvoices(pending);
				setChoices(
					Object.fromEntries(
						pending.map((i) => [
							i.invoiceId,
							{ action: "KEEP", amount: String(i.enrollmentAmount) },
						]),
					),
				);
			})
			.catch(() => setError(t("admin.notifications.settle.error")));
	}, [enrollmentId]);

	function choose(invoiceId: string, patch: Partial<Choice>) {
		setChoices((prev) => ({ ...prev, [invoiceId]: { ...prev[invoiceId], ...patch } as Choice }));
	}

	const needsAmount = (c: Choice) => c.action === "CHANGE_VALUE" || c.action === "CREDIT";
	const amountsValid = Object.values(choices).every(
		(c) => !needsAmount(c) || (c.amount.trim() !== "" && Number(c.amount) >= 0),
	);

	async function handleConfirm() {
		if (!invoices) return;
		setSaving(true);
		setError(null);
		const adjustments: InvoiceAdjustment[] = invoices.map((invoice) => {
			const choice = choices[invoice.invoiceId] as Choice;
			return needsAmount(choice)
				? { invoiceId: invoice.invoiceId, action: choice.action, amount: Number(choice.amount) }
				: { invoiceId: invoice.invoiceId, action: choice.action };
		});
		try {
			await settleCancelledEnrollment(enrollmentId, adjustments);
			onSettled();
		} catch {
			setError(t("admin.notifications.settle.error"));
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
				{invoices?.map((invoice) => {
					const choice = choices[invoice.invoiceId];
					if (!choice) return null;
					const label = `${invoice.referenceMonth} · ${invoice.status}`;
					return (
						<div key={invoice.invoiceId} className="space-y-2 rounded-lg border border-border p-3">
							<p className="text-sm font-medium text-on-surface">
								{t("admin.notifications.settle.invoiceLine", {
									month: invoice.referenceMonth,
									status: invoice.status,
									amount: invoice.enrollmentAmount.toFixed(2),
								})}
							</p>
							<select
								value={choice.action}
								onChange={(e) =>
									choose(invoice.invoiceId, { action: e.target.value as InvoiceAdjustmentAction })
								}
								className="w-full rounded border border-border bg-surface px-3 py-2 text-sm"
								aria-label={label}
							>
								{invoice.allowedActions.map((action) => (
									<option key={action} value={action}>
										{t(`admin.notifications.settle.action.${action}`)}
									</option>
								))}
							</select>
							{needsAmount(choice) && (
								<input
									type="number"
									step="0.01"
									min="0"
									value={choice.amount}
									onChange={(e) => choose(invoice.invoiceId, { amount: e.target.value })}
									className="w-32 rounded border border-border bg-surface px-3 py-2 text-sm"
									aria-label={`${t("admin.notifications.settle.amountLabel")} ${label}`}
								/>
							)}
						</div>
					);
				})}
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
