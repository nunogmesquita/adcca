import { t } from "@/i18n";

/**
 * What a status asks of the reader, the same in every portal:
 * success = in order, warning = waiting or soon needs action, danger = needs action now,
 * neutral = closed or nothing to do.
 */
export type StatusTone = "success" | "warning" | "danger" | "neutral";

/** The Badge variant that draws each tone. */
export const TONE_BADGE = {
	success: "green",
	warning: "amber",
	danger: "red",
	neutral: "gray",
} as const satisfies Record<StatusTone, string>;

/** Background and text classes per tone, for a chip that is not a Badge. */
export const TONE_CLASSES = {
	success: "bg-status-success-bg text-status-success-text",
	warning: "bg-status-warning-bg text-status-warning-text",
	danger: "bg-status-danger-bg text-status-danger-text",
	neutral: "bg-status-neutral-bg text-status-neutral-text",
} as const satisfies Record<StatusTone, string>;

/** The Alert tone that matches each status tone (Alert has no neutral, so neutral reads as info). */
export const TONE_ALERT = {
	success: "success",
	warning: "warning",
	danger: "danger",
	neutral: "info",
} as const satisfies Record<StatusTone, string>;

/**
 * Every status shown as a badge, with its tone. Labels live in pt.ts under `status.<kind>`,
 * so a status reads and looks the same to the admin, the coach and the parent.
 */
export const STATUS_TONES = {
	enrollment: {
		ACTIVE: "success",
		WAITLISTED: "warning",
		CANCELLED: "neutral",
		COMPLETED: "neutral",
	},
	/** One Multibanco reference or MB WAY request issued for an invoice. */
	paymentInstrument: {
		PENDING: "warning",
		PAID: "success",
		// A duplicate payment that became the family's credit: settled, nothing to do.
		CREDITED: "neutral",
		EXPIRED: "neutral",
		SUPERSEDED: "neutral",
		FAILED: "danger",
	},
	/** Whether a coach can count on an athlete: injured athletes go amber while recovering. */
	availability: {
		AVAILABLE: "success",
		RECOVERING: "warning",
		UNAVAILABLE: "danger",
	},
	letter: {
		DRAFT: "warning",
		ISSUED: "success",
	},
	invoice: {
		PAID: "success",
		SENT: "warning",
		OVERDUE: "danger",
		DRAFT: "neutral",
		CANCELLED: "neutral",
		SUSPENDED: "neutral",
	},
	equipmentOrder: {
		PENDING: "warning",
		AWAITING: "warning",
		PARTIALLY_DELIVERED: "warning",
		COMPLETED: "success",
		CANCELLED: "neutral",
	},
	equipmentPayment: {
		NOT_INVOICED: "neutral",
		INVOICED: "warning",
		PAID: "success",
	},
	camp: {
		PENDING: "warning",
		INVOICED: "success",
		CANCELLED: "neutral",
		WAITLISTED: "warning",
	},
	emd: {
		VALID: "success",
		EXPIRING: "warning",
		EXPIRED: "danger",
		NOT_FIT: "danger",
		MISSING: "danger",
	},
	attendance: {
		PRESENT: "success",
		LATE: "warning",
		EXCUSED: "neutral",
		ABSENT: "danger",
		INJURED: "warning",
	},
	user: {
		ACTIVE: "success",
		PENDING: "warning",
		DISABLED: "neutral",
	},
	coachAccount: {
		NO_ACCOUNT: "neutral",
		INVITED: "warning",
		PROFILE_PENDING: "warning",
		ACTIVE: "success",
		INACTIVE: "neutral",
	},
} as const satisfies Record<string, Record<string, StatusTone>>;

export type StatusKind = keyof typeof STATUS_TONES;
export type StatusOf<K extends StatusKind> = keyof (typeof STATUS_TONES)[K] & string;

/** The tone of a status; an unknown one (a value the backend added later) is neutral. */
export function statusTone<K extends StatusKind>(kind: K, status: string): StatusTone {
	const tones = STATUS_TONES[kind] as Record<string, StatusTone>;
	return tones[status] ?? "neutral";
}

/** The label of a status; an unknown one shows its raw value rather than nothing. */
export function statusLabel<K extends StatusKind>(kind: K, status: string): string {
	if (!(status in STATUS_TONES[kind])) return status;
	// Every key under status.<kind> is a plain label; the cast only names one of them for t().
	return t(`status.${kind}.${status}` as "status.enrollment.ACTIVE");
}

/** An invoice the family still has to pay: sent, or past its due date. */
export function isUnpaidInvoice(status: string): boolean {
	return status === "SENT" || status === "OVERDUE";
}

/**
 * A camp sign-up (colónias or férias) shows "Lista de espera" while it waits for a place,
 * in admin and in the parent portal alike; a cancelled one still reads as cancelled.
 */
export function campStatus(enrollment: Readonly<{ status: string; waitlisted: boolean }>): string {
	return enrollment.waitlisted && enrollment.status !== "CANCELLED"
		? "WAITLISTED"
		: enrollment.status;
}

/**
 * The EMD label with its date when there is one ("Válido até 12/03/2029"), else the short label
 * ("EMD em falta"). The colour still comes from the status.
 */
export function emdStatusLabel(status: string, date?: string | null): string {
	if (date && (status === "VALID" || status === "EXPIRING" || status === "EXPIRED")) {
		return t(`status.emdDated.${status}` as "status.emdDated.VALID", { date });
	}
	return statusLabel("emd", status);
}
