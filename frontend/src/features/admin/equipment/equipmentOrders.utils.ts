import { t } from "@/i18n";

export const STATUS_LABELS: Record<string, string> = {
	get PENDING() {
		return t("admin.equipment.status.PENDING");
	},
	get AWAITING() {
		return t("admin.equipment.status.AWAITING");
	},
	get COMPLETED() {
		return t("admin.equipment.status.COMPLETED");
	},
	get CANCELLED() {
		return t("admin.equipment.status.CANCELLED");
	},
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
	get NOT_INVOICED() {
		return t("admin.equipment.paymentStatus.NOT_INVOICED");
	},
	get INVOICED() {
		return t("admin.equipment.paymentStatus.INVOICED");
	},
	get PAID() {
		return t("admin.equipment.paymentStatus.PAID");
	},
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
