import { StatusBadge } from "@/components/ui/StatusBadge";

/** An invoice's status as a coloured pill, shared by the admin parent page and the parent portal. */
export function InvoiceStatusBadge({ status }: Readonly<{ status: string }>) {
	return <StatusBadge kind="invoice" status={status} />;
}
