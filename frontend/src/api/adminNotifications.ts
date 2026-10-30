import type { CcExpiryStatus } from "./athletes";
import { authFetch } from "./authFetch";
import type { DuplicateReview } from "./duplicateReviews";
import { API_BASE_URL } from "./http";

export interface NotificationSection<T> {
	total: number;
	items: T[];
}

export interface CcExpiryNotification {
	athleteId: string;
	athleteName: string;
	ccValidity: string;
	status: CcExpiryStatus;
	/** When the parent was last asked for a new CC, or null. */
	renewalRequestedAt: string | null;
}

/** emailSent is false when email is disabled in this environment (the request is still recorded). */
export interface CcRenewalRequestResult {
	requestedAt: string;
	emailSent: boolean;
}

/** A parent who says their child is a coach's child, waiting for an admin to approve or dismiss. */
export interface CoachChildClaim {
	id: string;
	parentId: string;
	parentName: string;
	parentEmail: string;
	parentNif: string | null;
	createdAt: string | null;
}

/** An athlete waiting for a place in an activity, with their place in the queue. */
export interface WaitlistNotification {
	enrollmentId: string;
	athleteId: string;
	athleteName: string;
	activity: string;
	position: number;
}

/** A cancelled enrollment whose already-issued invoices still carry its charges. */
export interface CancelledToSettleNotification {
	enrollmentId: string;
	athleteId: string;
	athleteName: string;
	activity: string;
	cancelledAt: string;
	invoiceCount: number;
}

/** An athlete the parent archived by removing their last activity. */
export interface ParentArchivedNotification {
	athleteId: string;
	athleteName: string;
	archivedAt: string;
}

/** A kit that costs more than its items would one by one. */
export interface KitAbovePriceNotification {
	name: string;
	price: number;
	itemsTotal: number;
}

/** Everything the admin notification bell shows; badgeCount counts only items needing action now. */
export interface AdminNotifications {
	badgeCount: number;
	duplicates: NotificationSection<DuplicateReview>;
	ccExpiry: NotificationSection<CcExpiryNotification>;
	coachChildClaims: NotificationSection<CoachChildClaim>;
	waitlist: NotificationSection<WaitlistNotification>;
	cancelledToSettle: NotificationSection<CancelledToSettleNotification>;
	/** Informative only: not counted in the badge. */
	parentArchived: NotificationSection<ParentArchivedNotification>;
	kitsAbovePrice: NotificationSection<KitAbovePriceNotification>;
}

export type InvoiceAdjustmentAction = "KEEP" | "DISABLE" | "CHANGE_VALUE" | "CREDIT";

/** An issued invoice that still carries a cancelled enrollment's charges, with the choices open. */
export interface InvoiceToSettle {
	invoiceId: string;
	referenceMonth: string;
	status: string;
	/** What the cancelled enrollment is billed on this invoice. */
	enrollmentAmount: number;
	allowedActions: InvoiceAdjustmentAction[];
}

export interface InvoiceAdjustment {
	invoiceId: string;
	action: InvoiceAdjustmentAction;
	/** New amount (CHANGE_VALUE) or credit amount (CREDIT). */
	amount?: number;
}

export async function fetchInvoicesToSettle(enrollmentId: string): Promise<InvoiceToSettle[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/enrollments/${enrollmentId}/invoice-adjustments`,
	);
	return response.json();
}

/** Applies the decision per invoice (those not named stay as they are) and closes the alert. */
export async function settleCancelledEnrollment(
	enrollmentId: string,
	adjustments: InvoiceAdjustment[],
): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/enrollments/${enrollmentId}/invoice-adjustments`, {
		method: "PUT",
		body: JSON.stringify({ adjustments }),
	});
}

export async function fetchAdminNotifications(): Promise<AdminNotifications> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/notifications`);
	return response.json();
}

/**
 * Approving flags the parent, so the coach-child discount applies to future bills. Naming the coach
 * also links them to the parent's athletes.
 */
export async function approveCoachChildClaim(id: string, coachId?: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/coach-child-claims/${id}/approve`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ coachId }),
	});
}

export async function dismissCoachChildClaim(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/coach-child-claims/${id}/dismiss`, {
		method: "POST",
	});
}

/** Emails the athlete's parent asking for a photo of the new CC. */
export async function requestCcRenewal(athleteId: string): Promise<CcRenewalRequestResult> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/athletes/${athleteId}/cc-renewal-request`,
		{ method: "POST" },
	);
	return response.json();
}
