import { useState } from "react";
import { type InvoiceDetail, markInvoicePaid } from "@/api/invoices";
import { ConfirmDialog } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";

interface MarkPaidButtonProps {
	invoiceId: string;
	onPaid: (invoice: InvoiceDetail) => void;
}

/** Records a payment made by hand, after the admin confirms it. */
export function MarkPaidButton({ invoiceId, onPaid }: Readonly<MarkPaidButtonProps>) {
	const [confirming, setConfirming] = useState(false);
	const [saving, setSaving] = useState(false);

	/** A failure reaches the global error toast. */
	async function pay() {
		setSaving(true);
		try {
			onPaid(await markInvoicePaid(invoiceId));
		} finally {
			setSaving(false);
			setConfirming(false);
		}
	}

	return (
		<>
			<Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
				{t("admin.parents.invoices.markPaid")}
			</Button>
			<ConfirmDialog
				open={confirming}
				variant="primary"
				title={t("admin.parents.invoices.markPaid")}
				message={t("admin.parents.invoices.markPaidConfirm")}
				confirmLabel={t("admin.parents.invoices.markPaid")}
				loading={saving}
				onConfirm={() => void pay()}
				onCancel={() => setConfirming(false)}
			/>
		</>
	);
}
