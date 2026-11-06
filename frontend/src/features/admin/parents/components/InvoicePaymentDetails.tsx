import type { PaymentInstrument } from "@/api/invoices";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import { money } from "@/utils/money";

interface InvoicePaymentDetailsProps {
	dueDate: string | null;
	paymentNoteNumber: string | null;
	payments: PaymentInstrument[];
}

type BadgeVariant = "green" | "amber" | "red" | "gray" | "blue";

const STATUS_VARIANT: Record<string, BadgeVariant> = {
	PENDING: "amber",
	PAID: "green",
	CREDITED: "blue",
	EXPIRED: "gray",
	SUPERSEDED: "gray",
	FAILED: "red",
};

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
			{payments.length > 0 && (
				<ul className="space-y-1.5">
					{payments.map((payment) => (
						<li key={payment.orderId} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
							<span className="font-medium text-on-surface">
								{t(`admin.parents.invoices.method.${payment.method}`)}
							</span>
							<Badge variant={STATUS_VARIANT[payment.status] ?? "gray"}>
								{t(`admin.parents.invoices.instrumentStatus.${payment.status}`)}
							</Badge>
							<span className="text-text-muted">{money(payment.amount)}</span>
							{payment.reference && (
								<span className="text-text-muted">
									{t("admin.parents.invoices.entityReference", {
										entity: payment.entity ?? "",
										reference: payment.reference,
									})}
								</span>
							)}
							{payment.payLinkUrl && (
								<a
									href={payment.payLinkUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="text-primary hover:underline"
								>
									{t("admin.parents.invoices.paymentLink")}
								</a>
							)}
							{payment.status === "PENDING" && payment.expiresAt && (
								<span className="text-text-light">
									{t("admin.parents.invoices.validUntil", {
										date: lastPayableDay(payment.expiresAt),
									})}
								</span>
							)}
							{payment.paidAt && (
								<span className="text-text-light">
									{t("admin.parents.invoices.paidAt", { date: formatDate(payment.paidAt) })}
								</span>
							)}
							{payment.status === "CREDITED" && (
								<span className="text-status-accent-text">
									{t("admin.parents.invoices.creditedNote")}
								</span>
							)}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

function formatDate(value: string): string {
	return new Date(value).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" });
}

/** An instrument expires at the start of the day after its last payable day. */
function lastPayableDay(expiresAt: string): string {
	return formatDate(new Date(new Date(expiresAt).getTime() - 1000).toISOString());
}
