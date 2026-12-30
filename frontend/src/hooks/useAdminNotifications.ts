import { useCallback, useEffect, useState } from "react";
import { type AdminNotifications, fetchAdminNotifications } from "@/api/adminNotifications";

const POLL_MS = 60_000;

/** Fired on window when what the bell lists changed elsewhere (e.g. Configurações > Notificações). */
export const ADMIN_NOTIFICATIONS_CHANGED = "adcca:admin-notifications-changed";

/**
 * Polls the admin notification bell. Refreshes on mount, on an interval, on window focus and on
 * [ADMIN_NOTIFICATIONS_CHANGED].
 * Exposes a manual refresh for use after an action (dismiss, request sent).
 */
export function useAdminNotifications() {
	const [notifications, setNotifications] = useState<AdminNotifications>({ badgeCount: 0 });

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
		window.addEventListener(ADMIN_NOTIFICATIONS_CHANGED, onFocus);
		return () => {
			clearInterval(timer);
			window.removeEventListener("focus", onFocus);
			window.removeEventListener(ADMIN_NOTIFICATIONS_CHANGED, onFocus);
		};
	}, [refresh]);

	return { notifications, refresh };
}
