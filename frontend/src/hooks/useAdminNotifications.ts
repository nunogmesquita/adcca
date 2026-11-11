import { useCallback, useEffect, useState } from "react";
import { type AdminNotifications, fetchAdminNotifications } from "@/api/adminNotifications";

const POLL_MS = 60_000;

const EMPTY: AdminNotifications = {
	badgeCount: 0,
	duplicates: { total: 0, items: [] },
	ccExpiry: { total: 0, items: [] },
	teamCcExpiry: { total: 0, items: [] },
	coachChildClaims: { total: 0, items: [] },
	waitlist: { total: 0, items: [] },
	cancelledToSettle: { total: 0, items: [] },
	parentArchived: { total: 0, items: [] },
	kitsAbovePrice: { total: 0, items: [] },
	parentChanges: { total: 0, items: [] },
	emailChangeRequests: { total: 0, items: [] },
};

/**
 * Polls the admin notification bell. Refreshes on mount, on an interval, and on window focus.
 * Exposes a manual refresh for use after an action (dismiss, request sent).
 */
export function useAdminNotifications() {
	const [notifications, setNotifications] = useState<AdminNotifications>(EMPTY);

	const refresh = useCallback(async () => {
		try {
			setNotifications(await fetchAdminNotifications());
		} catch {
			// Bell is best-effort; ignore transient errors.
		}
	}, []);

	useEffect(() => {
		refresh();
		const timer = setInterval(refresh, POLL_MS);
		const onFocus = () => refresh();
		window.addEventListener("focus", onFocus);
		return () => {
			clearInterval(timer);
			window.removeEventListener("focus", onFocus);
		};
	}, [refresh]);

	return { notifications, refresh };
}
