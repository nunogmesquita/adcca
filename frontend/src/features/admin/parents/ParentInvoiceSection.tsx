import { useCallback, useEffect, useState } from "react";
import {
	cancelInvoice,
	fetchInvoiceDetail,
	fetchInvoicesByParent,
	type InvoiceDetail,
	type InvoiceListItem,
	remindInvoice,
	resendInvoiceEmail,
} from "@/api/invoices";
import { ConfirmDialog, EmptyState, ICONS, Icon, LoadError, LoadingState } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { isUnpaidInvoice } from "@/components/ui/status";
import { t } from "@/i18n";
import { formatMonth } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { InvoiceBreakdown } from "../shared/InvoiceBreakdown";
import { MarkPaidButton } from "../shared/MarkPaidButton";

interface ParentInvoiceSectionProps {
	parentId: string;
}

export function ParentInvoiceSection({ parentId }: Readonly<ParentInvoiceSectionProps>) {
	const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
	const [loading, setLoading] = useState(true);
	// A failed load is not "no invoices": the admin might act on a family that does owe.
	const [loadFailed, setLoadFailed] = useState(false);
	const [expandedId, setExpandedId] = useState<string | null>(null);
	const [detail, setDetail] = useState<InvoiceDetail | null>(null);
	const [remindedId, setRemindedId] = useState<string | null>(null);
	const [resentId, setResentId] = useState<string | null>(null);
	/** The email being sent, so a second click doesn't send it twice. */
	const [sending, setSending] = useState<string | null>(null);
	const [cancellingId, setCancellingId] = useState<string | null>(null);

	/** Sends one email; a failure reaches the global error toast. */
	async function send(key: string, action: () => Promise<unknown>, done: () => void) {
		if (sending) return;
		setSending(key);
		try {
			await action();
			done();
		} finally {
			setSending(null);
		}
	}

	const handleRemind = (invoiceId: string) =>
		send(
			`remind-${invoiceId}`,
			() => remindInvoice(invoiceId),
			() => setRemindedId(invoiceId),
		);

	const handleResend = (invoiceId: string) =>
		send(
			`resend-${invoiceId}`,
			() => resendInvoiceEmail(invoiceId),
			() => setResentId(invoiceId),
		);

	async function handleCancel(invoiceId: string) {
		setCancellingId(null);
		const updated = await cancelInvoice(invoiceId);
		setInvoices((prev) =>
			prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: updated.status } : inv)),
		);
		setDetail((prev) => (prev && prev.id === invoiceId ? updated : prev));
	}

	const cancellable = (status: string) => status === "DRAFT" || isUnpaidInvoice(status);

	const load = useCallback(() => {
		setLoading(true);
		setLoadFailed(false);
		fetchInvoicesByParent(parentId)
			.then(setInvoices)
			.catch(() => setLoadFailed(true))
			.finally(() => setLoading(false));
	}, [parentId]);

	useEffect(load, [load]);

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
		return <LoadingState />;
	}

	if (loadFailed) return <LoadError onRetry={load} />;

	if (invoices.length === 0) {
		return <EmptyState variant="section" message={t("admin.parents.invoices.noInvoices")} />;
	}

	return (
		<div className="space-y-2">
			{invoices.map((inv) => (
				<div key={inv.id} className="rounded-lg border border-border bg-surface overflow-hidden">
					<button
						type="button"
						onClick={() => handleExpand(inv.id)}
						aria-expanded={expandedId === inv.id}
						className="flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-bg-light"
					>
						<span className="min-w-0 flex-1 text-sm font-medium text-on-surface">
							{formatMonth(inv.referenceMonth)}
						</span>
						<span className="text-sm font-semibold tabular-nums text-on-surface">
							{money(inv.netAmount)}
						</span>
						<StatusBadge kind="invoice" status={inv.status} />
						<Icon
							name={expandedId === inv.id ? ICONS.collapse : ICONS.expand}
							className="text-text-light"
						/>
					</button>

					{expandedId === inv.id && detail && (
						<div className="border-t border-border px-4 py-4 space-y-3">
							<InvoiceBreakdown detail={detail} />
							<div className="flex flex-wrap items-center gap-2 pt-2">
								{isUnpaidInvoice(inv.status) && (
									<MarkPaidButton
										invoiceId={inv.id}
										onPaid={(updated) => {
											setInvoices((prev) =>
												prev.map((i) =>
													i.id === updated.id
														? { ...i, status: updated.status, paidAt: updated.paidAt }
														: i,
												),
											);
											setDetail(updated);
										}}
									/>
								)}
								{isUnpaidInvoice(inv.status) && (
									<Button
										onClick={() => void handleResend(inv.id)}
										disabled={sending !== null}
										aria-busy={sending === `resend-${inv.id}`}
										variant="linkMuted"
										size="sm"
										className="disabled:cursor-wait"
									>
										{resentId === inv.id
											? t("admin.parents.invoices.emailResent")
											: t("admin.parents.invoices.resendEmail")}
									</Button>
								)}
								{isUnpaidInvoice(inv.status) && (
									<Button
										onClick={() => void handleRemind(inv.id)}
										disabled={sending !== null}
										aria-busy={sending === `remind-${inv.id}`}
										variant="linkMuted"
										size="sm"
										className="disabled:cursor-wait"
									>
										{remindedId === inv.id
											? t("admin.parents.invoices.reminderSent")
											: t("admin.parents.invoices.sendReminder")}
									</Button>
								)}
								{cancellable(inv.status) && (
									<Button onClick={() => setCancellingId(inv.id)} variant="link" size="sm">
										{t("admin.parents.invoices.cancelInvoice")}
									</Button>
								)}
							</div>
						</div>
					)}
				</div>
			))}
			<ConfirmDialog
				open={cancellingId !== null}
				title={t("admin.parents.invoices.cancelInvoice")}
				message={t("admin.parents.invoices.cancelConfirm")}
				confirmLabel={t("admin.parents.invoices.cancelInvoice")}
				onConfirm={() => cancellingId && void handleCancel(cancellingId)}
				onCancel={() => setCancellingId(null)}
			/>
		</div>
	);
}
