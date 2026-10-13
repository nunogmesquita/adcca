/**
 * Shared enrollment status label mapper.
 * Used by Colónias and Férias Desportivas enrollment detail pages.
 */
import { t } from "@/i18n";

export function statusLabel(status: string): string {
	switch (status) {
		case "PENDING":
			return t("admin.feriasDesportivas.filters.statusPending");
		case "INVOICED":
			return t("admin.feriasDesportivas.filters.statusInvoiced");
		case "CANCELLED":
			return t("admin.feriasDesportivas.filters.statusCancelled");
		default:
			return status;
	}
}
