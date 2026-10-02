import { useEffect, useState } from "react";
import {
	cancelInvoice,
	fetchInvoiceDetail,
	fetchInvoicesByParent,
	type InvoiceDetail,
	type InvoiceListItem,
	remindInvoice,
	resendInvoiceEmail,
} from "@/api/invoices";
import { Badge, EmptyState } from "@/components/ui";
import { t } from "@/i18n";

interface ParentInvoiceSectionProps {
	parentId: string;
}

export function ParentInvoiceSection({ parentId }: Readonly<ParentInvoiceSectionProps>) {
	const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [expandedId, setExpandedId] = useState<string | null>(null);
	const [detail, setDetail] = useState<InvoiceDetail | null>(null);
	const [remindedId, setRemindedId] = useState<string | null>(null);

	async function handleRemind(invoiceId: string) {
		await remindInvoice(invoiceId);
		setRemindedId(invoiceId);
	}

	async function handleCancel(invoiceId: string) {
		if (!window.confirm(t("admin.parents.invoices.cancelConfirm"))) return;
		const updated = await cancelInvoice(invoiceId);
		setInvoices((prev) =>
			prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: updated.status } : inv)),
		);
		setDetail((prev) => (prev && prev.id === invoiceId ? updated : prev));
	}

	const cancellable = (status: string) =>
		status === "DRAFT" || status === "SENT" || status === "OVERDUE";

	useEffect(() => {
		fetchInvoicesByParent(parentId)
			.then(setInvoices)
			.catch(() => setInvoices([]))
			.finally(() => setLoading(false));
	}, [parentId]);

	async function handleExpand(invoiceId: string) {
		if (expandedId === invoiceId) {
			setExpandedId(null);
			setDetail(null);
			return;
		}
		setExpandedId(invoiceId);
		const data = await fetchInvoiceDetail(invoiceId);
		setDetail(data);
	}

	if (loading) {
		return <p className="text-sm text-text-light">{t("admin.parents.invoices.loadingInvoices")}</p>;
	}

	if (invoices.length === 0) {
		return <EmptyState message={t("admin.parents.invoices.noInvoices")} />;
	}

	return (
		<div className="space-y-2">
			{invoices.map((inv) => (
				<div key={inv.id} className="rounded-lg border border-border bg-surface overflow-hidden">
					<button
						type="button"
						onClick={() => handleExpand(inv.id)}
						className="w-full flex items-center justify-between px-4 py-3 hover:bg-bg-light cursor-pointer"
					>
						<div className="flex items-center gap-3">
							<span className="text-sm font-medium text-on-surface">
								{formatMonth(inv.referenceMonth)}
							</span>
							<InvoiceStatusBadge status={inv.status} />
						</div>
						<div className="flex items-center gap-3">
							<span className="text-sm font-semibold text-on-surface">
								{inv.netAmount.toFixed(2)} EUR
							</span>
							<span className="text-xs text-text-light">{expandedId === inv.id ? "▲" : "▼"}</span>
						</div>
					</button>

					{expandedId === inv.id && detail && (
						<div className="border-t border-border px-4 py-4 space-y-3">
							<div className="space-y-1">
								{detail.lineItems.map((item, idx) => (
									<div key={item.id ?? idx} className="flex justify-between text-sm">
										<span className="text-text-muted">{item.description}</span>
										<span className="text-on-surface">{item.amount.toFixed(2)} EUR</span>
									</div>
								))}
							</div>
							{detail.creditApplied > 0 && (
								<div className="flex justify-between text-sm text-status-success-text">
									<span>{t("admin.parents.invoices.creditApplied")}</span>
									<span>-{detail.creditApplied.toFixed(2)} EUR</span>
								</div>
							)}
							<div className="flex justify-between text-sm font-semibold border-t border-border/50 pt-2">
								<span>{t("common.total")}</span>
								<span>{detail.netAmount.toFixed(2)} EUR</span>
							</div>
							<div className="flex items-center gap-2 pt-2">
								{inv.payLinkUrl && (
									<a
										href={inv.payLinkUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="text-xs text-primary hover:underline"
									>
										{t("admin.parents.invoices.paymentLink")}
									</a>
								)}
								{(inv.status === "SENT" || inv.status === "OVERDUE") && (
									<button
										type="button"
										onClick={() => void resendInvoiceEmail(inv.id)}
										className="text-xs text-text-light hover:text-primary cursor-pointer"
									>
										{t("admin.parents.invoices.resendEmail")}
									</button>
								)}
								{(inv.status === "SENT" || inv.status === "OVERDUE") && (
									<button
										type="button"
										onClick={() => void handleRemind(inv.id)}
										className="text-xs text-text-light hover:text-primary cursor-pointer"
									>
										{remindedId === inv.id
											? t("admin.parents.invoices.reminderSent")
											: t("admin.parents.invoices.sendReminder")}
									</button>
								)}
								{cancellable(inv.status) && (
									<button
										type="button"
										onClick={() => void handleCancel(inv.id)}
										className="text-xs text-primary hover:underline cursor-pointer"
									>
										{t("admin.parents.invoices.cancelInvoice")}
									</button>
								)}
								{inv.paidAt && (
									<span className="text-xs text-text-light">
										{t("admin.parents.invoices.paidAt", {
											date: new Date(inv.paidAt).toLocaleDateString("pt-PT"),
										})}
									</span>
								)}
							</div>
						</div>
					)}
				</div>
			))}
		</div>
	);
}

function InvoiceStatusBadge({ status }: Readonly<{ status: string }>) {
	const variants: Record<string, "green" | "amber" | "red" | "gray"> = {
		PAID: "green",
		SENT: "amber",
		OVERDUE: "red",
		DRAFT: "gray",
		CANCELLED: "gray",
		SUSPENDED: "gray",
	};
	const labels: Record<string, string> = {
		PAID: t("admin.parents.invoices.statusPaid"),
		SENT: t("admin.parents.invoices.statusSent"),
		OVERDUE: t("admin.parents.invoices.statusOverdue"),
		DRAFT: t("admin.parents.invoices.statusDraft"),
		CANCELLED: t("admin.parents.invoices.statusCancelled"),
		SUSPENDED: t("admin.parents.invoices.statusSuspended"),
	};
	return <Badge variant={variants[status] ?? "gray"}>{labels[status] ?? status}</Badge>;
}

function formatMonth(referenceMonth: string): string {
	const [year, month] = referenceMonth.split("-");
	const months = [
		"Jan",
		"Fev",
		"Mar",
		"Abr",
		"Mai",
		"Jun",
		"Jul",
		"Ago",
		"Set",
		"Out",
		"Nov",
		"Dez",
	];
	return `${months[Number(month) - 1]} ${year}`;
}
