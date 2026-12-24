import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export interface AssociationSettings {
	siblingDiscount: number;
	multiActivityDiscount: number;
	coachChildDiscount: number;
	siblingMultiActivityCumulative: boolean;
	siblingCoachChildCumulative: boolean;
	multiActivityCoachChildCumulative: boolean;
	/** For a son or daughter of an educator of the Colégio; 0 means none. */
	educatorChildDiscount: number;
	siblingEducatorChildCumulative: boolean;
	multiActivityEducatorChildCumulative: boolean;
	coachChildEducatorChildCumulative: boolean;
	paymentDayOfMonth: number;
	/** Days from sending an invoice to its due date (Vencimento). */
	paymentDueDays: number;
	/** Days after the due date during which the Multibanco reference and MB WAY link stay valid. */
	paymentGraceDays: number;
	/** Days between reminders once an invoice is overdue. */
	paymentReminderIntervalDays: number;
	/** Invoices are paid on our own page (/pagar) instead of the ifthenpay link. */
	invoicesOnPaymentPage: boolean;
	birthdayEmailEnabled: boolean;
	schedulesInfoItems: string[];
	/** Who signs a new ofício unless its template or the document says otherwise. */
}

export async function fetchSettings(): Promise<AssociationSettings> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/settings`);
	return response.json();
}

export async function updateSettings(request: AssociationSettings): Promise<AssociationSettings> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/settings`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

/** The kinds of item the admin bell lists, in the bell's order. */
export type AdminNotificationKind =
	| "DUPLICATES"
	| "CC_EXPIRY"
	| "TEAM_CC_EXPIRY"
	| "GUARDIAN_CC_EXPIRY"
	| "WAITLIST"
	| "CANCELLED_TO_SETTLE"
	| "PARENT_ARCHIVED"
	| "PARENT_REACTIVATED"
	| "KITS_ABOVE_PRICE"
	| "UNPLACED"
	| "PARENT_CHANGES"
	| "EMAIL_CHANGE_REQUESTS"
	| "SIBLING_CLAIMS"
	| "COACH_CHILD_CLAIMS"
	| "EDUCATOR_CHILD_CLAIMS"
	| "GAMES_MISSING_RESULT"
	| "CAMP_BILLING_GAPS"
	| "CAMP_REFUNDS"
	| "FERIAS_SIBLING_CLAIMS"
	| "FERIAS_EDUCATOR_CLAIMS"
	| "SHOP_ORDERS"
	| "SHOP_REFUNDS";

/** Whether the bell (and the dashboard) shows a kind, and whether the club is emailed about it. */
export interface AdminNotificationPreference {
	kind: AdminNotificationKind;
	inBell: boolean;
	byEmail: boolean;
}

export interface AdminNotificationSettings {
	/** Where the emails go; null when this environment sends no email. */
	emailRecipient: string | null;
	kinds: AdminNotificationPreference[];
}

export async function fetchNotificationSettings(): Promise<AdminNotificationSettings> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/settings/notifications`);
	return response.json();
}

/** Saves the kinds given; the others keep their choice. Returns every kind as stored. */
export async function updateNotificationSettings(
	changes: AdminNotificationPreference[],
): Promise<AdminNotificationSettings> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/settings/notifications`, {
		method: "PUT",
		body: JSON.stringify(changes),
	});
	return response.json();
}
