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

/**
 * A coaching licence that has expired (EXPIRED) or expires within 30 days (EXPIRING). A coach
 * with both licences in that state appears once for each.
 */
export interface LicenseExpiryNotification {
	coachId: string;
	coachName: string;
	licenseType: "TPTD" | "UEFA";
	licenseValidUntil: string;
	status: "EXPIRED" | "EXPIRING";
}

/** emailSent is false when email is disabled in this environment (the request is still recorded). */
export interface CcRenewalRequestResult {
	requestedAt: string;
	emailSent: boolean;
}

/** Everything the admin notification bell shows; badgeCount counts only items needing action now. */
export interface AdminNotifications {
	badgeCount: number;
	duplicates: NotificationSection<DuplicateReview>;
	ccExpiry: NotificationSection<CcExpiryNotification>;
	/** Missing from a server older than this section, so readers treat it as empty. */
	licenseExpiry?: NotificationSection<LicenseExpiryNotification>;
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
