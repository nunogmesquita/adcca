import { Badge } from "@/components/ui";
import { t } from "@/i18n";

type BadgeVariant = "green" | "amber" | "red" | "gray";

const VARIANTS: Record<string, BadgeVariant> = {
	PAID: "green",
	SENT: "amber",
	OVERDUE: "red",
	DRAFT: "gray",
	CANCELLED: "gray",
	SUSPENDED: "gray",
};

const LABEL_KEYS = {
	PAID: "admin.parents.invoices.statusPaid",
	SENT: "admin.parents.invoices.statusSent",
	OVERDUE: "admin.parents.invoices.statusOverdue",
	DRAFT: "admin.parents.invoices.statusDraft",
	CANCELLED: "admin.parents.invoices.statusCancelled",
	SUSPENDED: "admin.parents.invoices.statusSuspended",
} as const;

/** An invoice's status as a coloured pill, shared by the admin parent page and the parent portal. */
export function InvoiceStatusBadge({ status }: Readonly<{ status: string }>) {
	const key = LABEL_KEYS[status as keyof typeof LABEL_KEYS];
	return <Badge variant={VARIANTS[status] ?? "gray"}>{key ? t(key) : status}</Badge>;
}

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** "2026-11" as "Nov 2026". */
export function formatReferenceMonth(referenceMonth: string): string {
	const [year, month] = referenceMonth.split("-");
	return `${MONTHS[Number(month) - 1]} ${year}`;
}
