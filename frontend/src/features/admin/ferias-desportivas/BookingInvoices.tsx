import { fetchInvoiceDetail } from "@/api/invoices";
import { LoadError, LoadingState } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { InvoiceBreakdown } from "@/features/admin/shared/InvoiceBreakdown";
import { useAsync } from "@/hooks/useAsync";

/**
 * The booking's payment notes: what each charges, its status and how it can be or was paid. One
 * shared with siblings shows every child's line.
 */
export function BookingInvoices({ invoiceIds }: Readonly<{ invoiceIds: readonly string[] }>) {
	const invoices = useAsync(
		() => Promise.all(invoiceIds.map((id) => fetchInvoiceDetail(id))),
		[invoiceIds.join()],
		invoiceIds.length > 0,
	);

	if (invoiceIds.length === 0) return null;
	if (invoices.status === "loading") return <LoadingState />;
	if (invoices.status === "error") return <LoadError onRetry={invoices.reload} />;

	return (
		<ul className="mt-4 space-y-3">
			{invoices.data.map((invoice) => (
				<li key={invoice.id} className="space-y-3 rounded-lg border border-border p-3">
					<div className="flex justify-end">
						<StatusBadge kind="invoice" status={invoice.status} />
					</div>
					<InvoiceBreakdown detail={invoice} />
				</li>
			))}
		</ul>
	);
}
