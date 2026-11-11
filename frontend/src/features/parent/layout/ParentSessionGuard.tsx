import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router";
import { isPortalSessionError, refreshPortalSession } from "@/api/parentPortal";
import { clearParentVerificationToken } from "@/api/parentVerification";
import { IdleWarningDialog } from "@/auth/IdleWarningDialog";
import { IDLE_TIMEOUT_MS, idleRemainingMs } from "@/auth/idleSession";
import { useIdleLogout } from "@/auth/useIdleLogout";
import { PORTAL_LOGIN_ENDED, portalLoginFor } from "../hooks/usePortalData";

/** How often the token is renewed while the parent is using the portal (it lasts an hour). */
export const REFRESH_EVERY_MS = 10 * 60_000;

/**
 * Keeps a parent signed in the way the admin panel does: the token is renewed every ten minutes
 * while there was input in that time, up to 12 hours after the code; 30 minutes without input
 * sign the parent out, with a warning a minute ahead.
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
		const timer = window.setInterval(() => {
			const activeRecently = idleRemainingMs(Date.now()) > IDLE_TIMEOUT_MS - REFRESH_EVERY_MS;
			if (!activeRecently) return;
			refreshPortalSession().catch((error: unknown) => {
				if (isPortalSessionError(error)) end(error);
			});
		}, REFRESH_EVERY_MS);
		return () => window.clearInterval(timer);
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
