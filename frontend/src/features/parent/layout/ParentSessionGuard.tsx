import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router";
import { isPortalSessionError, refreshPortalSession } from "@/api/parentPortal";
import { clearParentVerificationToken } from "@/api/parentVerification";
import { IdleWarningDialog } from "@/auth/IdleWarningDialog";
import { IDLE_TIMEOUT_MS, idleRemainingMs } from "@/auth/idleSession";
import { ACTIVITY_EVENTS, useIdleLogout } from "@/auth/useIdleLogout";
import { PORTAL_LOGIN_ENDED, portalLoginFor } from "../hooks/usePortalData";

/** How often the token is renewed while the parent is using the portal (it lasts an hour). */
export const REFRESH_EVERY_MS = 10 * 60_000;

/**
 * Keeps a parent signed in the way the admin panel does: the token is renewed every ten minutes
 * while there was input in that time, and on the first input after a pause, up to 12 hours after
 * the code; an hour without input signs the parent out, with a warning a minute ahead.
 */
export function ParentSessionGuard() {
	const navigate = useNavigate();

	const end = useCallback(
		(reason?: unknown) => {
			clearParentVerificationToken();
			navigate(reason === undefined ? PORTAL_LOGIN_ENDED : portalLoginFor(reason), {
				replace: true,
			});
		},
		[navigate],
	);

	useEffect(() => {
		// Unknown on mount (a reload keeps an older token), so the first input renews it.
		let lastRenewed = 0;
		const renew = () => {
			lastRenewed = Date.now();
			refreshPortalSession().catch((error: unknown) => {
				if (isPortalSessionError(error)) end(error);
			});
		};
		const timer = window.setInterval(() => {
			const activeRecently = idleRemainingMs(Date.now()) > IDLE_TIMEOUT_MS - REFRESH_EVERY_MS;
			if (activeRecently) renew();
		}, REFRESH_EVERY_MS);
		// The token lasts as long as the idle timeout, so the timer alone could let it run out just
		// before a parent who comes back late in that hour: renew on their first input instead.
		const onActivity = () => {
			const now = Date.now();
			if (now - lastRenewed >= REFRESH_EVERY_MS && idleRemainingMs(now) > 0) renew();
		};
		for (const type of ACTIVITY_EVENTS) {
			window.addEventListener(type, onActivity, { capture: true, passive: true });
		}
		return () => {
			window.clearInterval(timer);
			for (const type of ACTIVITY_EVENTS) {
				window.removeEventListener(type, onActivity, { capture: true });
			}
		};
	}, [end]);

	const { warningSecondsLeft, stayActive } = useIdleLogout(true, () => end());
	return (
		<IdleWarningDialog
			secondsLeft={warningSecondsLeft}
			onStay={stayActive}
			onSignOut={() => end()}
		/>
	);
}
