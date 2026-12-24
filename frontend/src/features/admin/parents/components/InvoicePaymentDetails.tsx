import type { PaymentInstrument } from "@/api/invoices";
import { PaymentInstrumentList } from "@/features/admin/shared/PaymentInstrumentList";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

interface InvoicePaymentDetailsProps {
	dueDate: string | null;
	paymentNoteNumber: string | null;
	payments: PaymentInstrument[];
}

/** The invoice's due date, payment note number and every Multibanco reference / MB WAY link issued for it. */
export function InvoicePaymentDetails({
	dueDate,
	paymentNoteNumber,
	payments,
}: Readonly<InvoicePaymentDetailsProps>) {
	if (!dueDate && !paymentNoteNumber && payments.length === 0) return null;

	return (
		<div className="space-y-2 rounded-md bg-bg-light px-3 py-2 text-xs">
			<div className="flex flex-wrap gap-x-4 gap-y-1 text-text-muted">
				{dueDate && (
					<span>
						{t("admin.parents.invoices.dueDate")}: {formatDate(dueDate)}
					</span>
				)}
				{paymentNoteNumber && (
					<span>
						{t("admin.parents.invoices.paymentNote")}: {paymentNoteNumber}
					</span>
				)}
			</div>
			<PaymentInstrumentList payments={payments} />
		</div>
	);
}
