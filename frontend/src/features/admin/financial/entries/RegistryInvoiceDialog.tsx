import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { fetchInvoiceDetail, type InvoiceDetail } from "@/api/invoices";
import { Dialog, LoadError, LoadingState } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { isUnpaidInvoice } from "@/components/ui/status";
import { InvoiceBreakdown } from "@/features/admin/shared/InvoiceBreakdown";
import { MarkPaidButton } from "@/features/admin/shared/MarkPaidButton";
import { t } from "@/i18n";

interface RegistryInvoiceDialogProps {
	invoiceId: string;
	title: string;
	onClose: () => void;
	/** The invoice was just recorded as paid. */
	onPaid: (invoice: InvoiceDetail) => void;
}

/** The details of an invoice listed among the financial records. */
export function RegistryInvoiceDialog({
	invoiceId,
	title,
	onClose,
	onPaid,
}: Readonly<RegistryInvoiceDialogProps>) {
	const [detail, setDetail] = useState<InvoiceDetail | null>(null);
	const [loadFailed, setLoadFailed] = useState(false);

	const load = useCallback(() => {
		setLoadFailed(false);
		fetchInvoiceDetail(invoiceId)
			.then(setDetail)
			.catch(() => setLoadFailed(true));
	}, [invoiceId]);

	useEffect(load, [load]);

	let body = <LoadingState />;
	if (loadFailed) body = <LoadError onRetry={load} />;
	else if (detail) {
		body = (
			<div className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2 text-sm">
					<Link
						to={`/admin/encarregados-educacao/${detail.parentId}`}
						className="font-medium text-primary hover:underline"
					>
						{detail.parentName}
					</Link>
					<StatusBadge kind="invoice" status={detail.status} />
				</div>
				<InvoiceBreakdown detail={detail} />
				{isUnpaidInvoice(detail.status) && (
					<MarkPaidButton
						invoiceId={detail.id}
						onPaid={(updated) => {
							setDetail(updated);
							onPaid(updated);
						}}
					/>
				)}
			</div>
		);
	}

	return (
		<Dialog open onClose={onClose} title={t("admin.financial.entries.details")} description={title}>
			{body}
		</Dialog>
	);
}
