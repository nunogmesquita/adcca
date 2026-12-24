import type { IdDocumentType } from "@/utils/idDocuments";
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
	idDocumentType?: IdDocumentType;
	/** When the parent was last asked for a new CC, or null. */
	renewalRequestedAt: string | null;
}

/** A coach or staff member whose CC has expired or expires soon. */
export interface TeamCcExpiryNotification {
	coachId: string;
	coachName: string;
	kind: "COACH" | "STAFF";
	ccValidity: string;
	status: CcExpiryStatus;
}

/** A main guardian (EE) whose CC expired or expires soon. */
export interface GuardianCcExpiryNotification {
	parentId: string;
	parentName: string;
	ccValidity: string;
	status: CcExpiryStatus;
	idDocumentType?: IdDocumentType;
}

/** emailSent is false when email is disabled in this environment (the request is still recorded). */
export interface CcRenewalRequestResult {
	requestedAt: string;
	emailSent: boolean;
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

/** An athlete enrolled in an activity with teams, waiting for the admin to choose one. */
export interface UnplacedAthleteNotification {
	enrollmentId: string;
	athleteId: string;
	athleteName: string;
	sport: string;
	level: string;
}

/** Everything the admin notification bell shows; badgeCount counts only items needing action now. */
export interface AdminNotifications {
	badgeCount: number;
	duplicates: NotificationSection<DuplicateReview>;
	ccExpiry: NotificationSection<CcExpiryNotification>;
	teamCcExpiry: NotificationSection<TeamCcExpiryNotification>;
	/** Main guardians of athletes not archived. */
	guardianCcExpiry?: NotificationSection<GuardianCcExpiryNotification>;
	waitlist: NotificationSection<WaitlistNotification>;
	cancelledToSettle: NotificationSection<CancelledToSettleNotification>;
	/** Informative only: not counted in the badge. */
	parentArchived: NotificationSection<ParentArchivedNotification>;
	/** Archived EEs brought back by a new sign-up. Informative only: not counted in the badge. */
	parentReactivated?: NotificationSection<ParentReactivatedNotification>;
	kitsAbovePrice: NotificationSection<KitAbovePriceNotification>;
	parentChanges: NotificationSection<ParentChangeNotification>;
	emailChangeRequests: NotificationSection<EmailChangeRequestNotification>;
	/** Dashboard only: not counted in the badge. */
	unplaced?: NotificationSection<UnplacedAthleteNotification>;
	/** "Tem irmãos" declared on the enrolment form with no sibling found. */
	siblingClaims?: NotificationSection<DiscountClaimNotification>;
	/** "Filho(a) de treinador" declared on the enrolment form and not confirmed. */
	coachChildClaims?: NotificationSection<DiscountClaimNotification>;
	/** "Filho(a) de educador(a)" answered on a form: it already counts, to confirm or reject. */
	educatorChildClaims?: NotificationSection<DiscountClaimNotification>;
	/** Games that ended more than three hours ago without a score. */
	gamesMissingResult?: NotificationSection<GameResultMissingNotification>;
	/** Camp places whose billing failed, to bill again. */
	campBillingGaps?: NotificationSection<CampBillingGapNotification>;
	/** Camp money owed back by hand (Férias and Colónias). */
	campRefunds?: NotificationSection<CampRefundNotification>;
	/** Férias sibling discounts claimed on the form, to link or turn down. */
	feriasSiblingClaims?: NotificationSection<FeriasSiblingClaimNotification>;
	/** Férias "child of an educator" answers from the form, to confirm or turn down. */
	feriasEducatorClaims?: NotificationSection<FeriasSiblingClaimNotification>;
	/** Loja orders paid and not started on yet. */
	shopOrders?: NotificationSection<ShopOrderNotification>;
	/** Money owed back to Loja buyers, to pay by hand. */
	shopRefunds?: NotificationSection<ShopRefundNotification>;
}

export interface ShopOrderNotification {
	orderId: string;
	orderNumber: string;
	/** Null once the buyer's data was erased. */
	buyerName: string | null;
	amount: number;
}

export interface ShopRefundNotification extends ShopOrderNotification {
	refundId: string;
}

export interface FeriasSiblingClaimNotification {
	enrollmentId: string;
	childName: string;
	parentName: string;
	editionName: string;
}

/** A camp place whose billing failed: still to charge (or refund, when negative). */
export interface CampBillingGapNotification {
	/** FERIAS for now. */
	kind: string;
	enrollmentId: string;
	childName: string;
	parentName: string;
	editionName: string;
	amount: number;
}

/** A camp refund the club still has to make; it clears once marked refunded. */
export interface CampRefundNotification {
	refundId: string;
	/** FERIAS or COLONIAS. */
	kind: string;
	enrollmentId: string;
	childName: string;
	editionName: string;
	amount: number;
}

/** A game played with no result typed yet; it clears once someone saves the score. */
export interface GameResultMissingNotification {
	eventId: string;
	teamId: string;
	teamName: string;
	sport: string;
	opponent: string;
	startsAt: string;
}

export type DiscountClaimKind = "SIBLING" | "COACH_CHILD" | "EDUCATOR_CHILD";

/** A discount a parent declared on the enrolment form that an admin has to confirm or reject. */
export interface DiscountClaimNotification {
	athleteId: string;
	athleteName: string;
	athleteGender: string;
	parentId: string;
	parentName: string;
}

/** A parent's own change to the family's data, waiting for an admin to mark it seen. */
export interface ParentChangeNotification {
	id: string;
	parentId: string;
	parentName: string;
	athleteId: string | null;
	athleteName: string | null;
	kind: "EDIT" | "CONSENT" | "DOCUMENT";
	fields: string[];
	/** The new birth date no longer fits one of the child's activities. */
	outOfAgeGroup: boolean;
	createdAt: string | null;
}

/** A parent's request to change their sign-in email. */
export interface EmailChangeRequestNotification {
	id: string;
	parentId: string;
	parentName: string;
	currentEmail: string;
	requestedEmail: string;
	note: string | null;
	createdAt: string | null;
}

export async function markParentChangeSeen(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/parent-changes/${id}/seen`, { method: "POST" });
}

export async function applyEmailChange(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/parent-changes/${id}/apply`, { method: "POST" });
}

export async function rejectEmailChange(id: string, reason: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/parent-changes/${id}/reject`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ reason }),
	});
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

/** Emails the athlete's parent asking for a photo of the new CC. */
export async function requestCcRenewal(athleteId: string): Promise<CcRenewalRequestResult> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/athletes/${athleteId}/cc-renewal-request`,
		{ method: "POST" },
	);
	return response.json();
}

/** The declared sibling or coach parent does not exist: no discount, and the bell item goes. */
/** The admin confirmed a parent's "filho(a) de educador(a)": the discount stays. */
export async function confirmEducatorChildClaim(athleteId: string): Promise<void> {
	await authFetch(
		`${API_BASE_URL}/api/v1/admin/notifications/discount-claims/${athleteId}/EDUCATOR_CHILD/confirm`,
		{ method: "POST" },
	);
}

export async function rejectDiscountClaim(
	athleteId: string,
	kind: DiscountClaimKind,
): Promise<void> {
	await authFetch(
		`${API_BASE_URL}/api/v1/admin/notifications/discount-claims/${athleteId}/${kind}/reject`,
		{
			method: "POST",
		},
	);
}

/** An archived EE who signed up again with the same email and is active again. */
export interface ParentReactivatedNotification {
	parentId: string;
	parentName: string;
	reactivatedAt: string;
}
