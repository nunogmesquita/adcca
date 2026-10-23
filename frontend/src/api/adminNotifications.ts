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

/** Everything the admin notification bell shows; badgeCount counts only items needing action now. */
export interface AdminNotifications {
	badgeCount: number;
	duplicates: NotificationSection<DuplicateReview>;
	ccExpiry: NotificationSection<CcExpiryNotification>;
	coachChildClaims: NotificationSection<CoachChildClaim>;
	waitlist: NotificationSection<WaitlistNotification>;
}

export async function fetchAdminNotifications(): Promise<AdminNotifications> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/notifications`);
	return response.json();
}

/** Approving flags the parent, so the coach-child discount applies to future bills. */
export async function approveCoachChildClaim(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/coach-child-claims/${id}/approve`, {
		method: "POST",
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
