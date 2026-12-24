import type { InvoiceDetail } from "@/api/invoices";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { InvoicePaymentDetails } from "../parents/components/InvoicePaymentDetails";

/** What an invoice charges and how it can be or was paid. */
export function InvoiceBreakdown({ detail }: Readonly<{ detail: InvoiceDetail }>) {
	return (
		<>
			<div className="space-y-1">
				{detail.lineItems.map((item, idx) => (
					<div key={item.id ?? idx} className="flex justify-between gap-3 text-sm">
						<span className="text-text-muted">{item.description}</span>
						<span className="text-on-surface">{money(item.amount)}</span>
					</div>
				))}
			</div>
			{detail.creditApplied > 0 && (
				<div className="flex justify-between text-sm text-status-success-text">
					<span>{t("admin.parents.invoices.creditApplied")}</span>
					<span>{money(-detail.creditApplied)}</span>
				</div>
			)}
			<div className="flex justify-between border-t border-border/50 pt-2 text-sm font-semibold">
				<span>{t("common.total")}</span>
				<span>{money(detail.netAmount)}</span>
			</div>
			<InvoicePaymentDetails
				dueDate={detail.dueDate}
				paymentNoteNumber={detail.paymentNoteNumber}
				payments={detail.payments}
				paymentToken={detail.paymentToken}
			/>
			{detail.paidAt && (
				<p className="text-xs text-text-light">
					{t("admin.parents.invoices.paidAt", { date: formatDate(detail.paidAt) })}
				</p>
			)}
		</>
	);
}
