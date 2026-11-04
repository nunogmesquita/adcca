import { useState } from "react";
import { useParams } from "react-router";
import {
	downloadPortalInvoicePdf,
	fetchPortalInvoice,
	type PortalInvoiceDetail,
} from "@/api/parentPortal";
import { eurosWithCents } from "@/components/charts/chartTooltip";
import { Alert, BackButton, Button, PageHeader, Panel } from "@/components/ui";
import {
	formatReferenceMonth,
	InvoiceStatusBadge,
} from "@/features/admin/shared/InvoiceStatusBadge";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { PaymentInstructions } from "../components/PaymentInstructions";
import { usePortalData } from "../hooks/usePortalData";

/** One invoice: how to pay it while open, what it includes, its PDFs. */
export function ParentInvoicePage() {
	const { id = "" } = useParams();
	const invoice = usePortalData(() => fetchPortalInvoice(id), [id]);
	return (
		<div className="max-w-2xl space-y-4">
			<BackButton to="/encarregado/pagamentos" label={t("parent.invoice.back")} />
			{invoice.status === "ready" ? (
				<InvoiceBody detail={invoice.data} />
			) : (
				<Panel title={t("parent.invoice.back")} status={invoice.status} onRetry={invoice.reload} />
			)}
		</div>
	);
}

function InvoiceBody({ detail }: Readonly<{ detail: PortalInvoiceDetail }>) {
	const { summary } = detail;
	const [downloadError, setDownloadError] = useState(false);
	const download = (kind: "receipt" | "payment-note") => {
		setDownloadError(false);
		downloadPortalInvoicePdf(summary.id, kind).catch(() => setDownloadError(true));
	};
	const open = summary.status === "SENT" || summary.status === "OVERDUE";
	return (
		<>
			<PageHeader
				compact
				title={t("parent.invoice.title", { month: formatReferenceMonth(summary.referenceMonth) })}
				titleAside={<InvoiceStatusBadge status={summary.status} />}
				subtitle={
					open && summary.dueDate
						? t("parent.payments.payBy", { date: formatDate(summary.dueDate) })
						: summary.paidAt
							? t("parent.payments.paidOn", { date: formatDate(summary.paidAt) })
							: undefined
				}
			/>
			<p className="font-display text-5xl font-extrabold leading-none text-on-surface">
				{eurosWithCents(summary.netAmount)}
			</p>
			{open && (
				<section className="rounded-xl border border-border bg-surface p-4">
					<PaymentInstructions detail={detail} />
				</section>
			)}
			{summary.status === "SUSPENDED" && <Alert tone="info">{t("parent.invoice.suspended")}</Alert>}
			{summary.status === "CANCELLED" && <Alert tone="info">{t("parent.invoice.cancelled")}</Alert>}

			<section
				aria-labelledby="lines-title"
				className="rounded-xl border border-border bg-surface p-4"
			>
				<h2 id="lines-title" className="mb-2 text-sm font-semibold text-on-surface">
					{t("parent.invoice.lines")}
				</h2>
				<ul className="text-sm">
					{detail.lineItems.map((line) => (
						<li
							key={`${line.description}-${line.amount}`}
							className={`flex justify-between gap-3 py-1.5 ${line.amount < 0 ? "text-status-success-text" : ""}`}
						>
							<span>{line.description}</span>
							<span className="tabular-nums">{eurosWithCents(line.amount)}</span>
						</li>
					))}
					{detail.creditApplied > 0 && (
						<li className="flex justify-between gap-3 py-1.5 text-status-success-text">
							<span>{t("parent.invoice.creditApplied")}</span>
							<span className="tabular-nums">−{eurosWithCents(detail.creditApplied)}</span>
						</li>
					)}
					<li className="mt-1 flex justify-between gap-3 border-t border-border pt-2 font-semibold">
						<span>{t("parent.invoice.total")}</span>
						<span className="tabular-nums">{eurosWithCents(summary.netAmount)}</span>
					</li>
				</ul>
				<div className="mt-3 flex flex-wrap gap-2">
					{detail.hasPaymentNote && (
						<Button variant="outline" onClick={() => download("payment-note")}>
							<span aria-hidden="true" className="material-symbols-outlined text-[20px]">
								download
							</span>
							{t("parent.invoice.paymentNote")}
						</Button>
					)}
					{summary.hasReceipt && (
						<Button variant="outline" onClick={() => download("receipt")}>
							<span aria-hidden="true" className="material-symbols-outlined text-[20px]">
								receipt
							</span>
							{t("parent.invoice.receipt")}
						</Button>
					)}
				</div>
				{downloadError && (
					<p role="alert" className="mt-2 text-sm text-status-danger-text">
						{t("parent.invoice.downloadError")}
					</p>
				)}
			</section>
		</>
	);
}
