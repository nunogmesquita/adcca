import { StatusBadge } from "@/components/ui/StatusBadge";

/** An invoice's status as a coloured pill, shared by the admin parent page and the parent portal. */
export function InvoiceStatusBadge({ status }: Readonly<{ status: string }>) {
	return <StatusBadge kind="invoice" status={status} />;
}

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** "2026-11" as "Nov 2026". */
export function formatReferenceMonth(referenceMonth: string): string {
	const [year, month] = referenceMonth.split("-");
	return `${MONTHS[Number(month) - 1]} ${year}`;
}
