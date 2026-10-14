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
}

/** Everything the admin notification bell shows; badgeCount counts only items needing action now. */
export interface AdminNotifications {
	badgeCount: number;
	duplicates: NotificationSection<DuplicateReview>;
	ccExpiry: NotificationSection<CcExpiryNotification>;
}

export async function fetchAdminNotifications(): Promise<AdminNotifications> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/notifications`);
	return response.json();
}
