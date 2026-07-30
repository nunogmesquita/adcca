export const STATUS_LABELS: Record<string, string> = {
	PENDING: "Pendente",
	AWAITING: "A Aguardar",
	COMPLETED: "Concluído",
	CANCELLED: "Cancelado",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
	NOT_INVOICED: "Não faturado",
	INVOICED: "Faturado",
	PAID: "Pago",
};

export function statusVariant(status: string) {
	switch (status) {
		case "PENDING":
			return "amber";
		case "AWAITING":
			return "primary";
		case "COMPLETED":
			return "green";
		case "CANCELLED":
			return "red";
		default:
			return "gray";
	}
}

export function paymentVariant(status: string | null) {
	switch (status) {
		case "PAID":
			return "green";
		case "INVOICED":
			return "primary";
		default:
			return "gray";
	}
}

export function formatDate(isoString: string | null): string {
	if (!isoString) return "—";
	const date = new Date(isoString);
	return date.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDateTime(isoString: string | null): string {
	if (!isoString) return "—";
	const date = new Date(isoString);
	return date.toLocaleDateString("pt-PT", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}
