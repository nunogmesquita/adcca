/**
 * Shared enrollment status label mapper.
 * Used by Colónia and Férias Desportivas enrollment detail pages.
 */
export function statusLabel(status: string): string {
	switch (status) {
		case "PENDING":
			return "Pendente";
		case "INVOICED":
			return "Faturado";
		case "CANCELLED":
			return "Cancelado";
		default:
			return status;
	}
}
