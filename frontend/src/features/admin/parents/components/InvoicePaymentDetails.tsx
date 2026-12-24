import type { PaymentInstrument } from "@/api/invoices";
import { PaymentInstrumentList } from "@/features/admin/shared/PaymentInstrumentList";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

interface InvoicePaymentDetailsProps {
	dueDate: string | null;
	paymentNoteNumber: string | null;
	payments: PaymentInstrument[];
	/** Opens our payment page; null when the invoice can't be paid. */
	paymentToken?: string | null;
}

/** The invoice's due date, payment note number, payment page and every Multibanco reference / MB WAY link issued for it. */
export function InvoicePaymentDetails({
	dueDate,
	paymentNoteNumber,
	payments,
	paymentToken,
}: Readonly<InvoicePaymentDetailsProps>) {
	if (!dueDate && !paymentNoteNumber && payments.length === 0 && !paymentToken) return null;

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
				{paymentToken && (
					<a
						href={`/pagar/${paymentToken}`}
						target="_blank"
						rel="noopener noreferrer"
						className="text-primary hover:underline"
					>
						{t("admin.parents.invoices.paymentPage")}
					</a>
				)}
			</div>
			<PaymentInstrumentList payments={payments} />
		</div>
	);
}
