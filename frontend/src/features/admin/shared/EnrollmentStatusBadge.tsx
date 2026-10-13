import { Badge } from "@/components/ui/Badge";
import { statusLabel } from "./statusLabel";

type BadgeVariant = "amber" | "green" | "red" | "gray";

const STATUS_VARIANTS: Record<string, BadgeVariant> = {
	PENDING: "amber",
	INVOICED: "green",
	CANCELLED: "red",
};

/**
 * Status pill shared by the Colónias and Férias Desportivas enrollment tables.
 * Maps the enrollment status to a Badge variant and a localized label.
 */
export function EnrollmentStatusBadge({ status }: Readonly<{ status: string }>) {
	return <Badge variant={STATUS_VARIANTS[status] ?? "gray"}>{statusLabel(status)}</Badge>;
}
