import { useCallback } from "react";
import { useAuth } from "./AuthContext";
import { IdleWarningDialog } from "./IdleWarningDialog";
import { loginUrl } from "./logoutReason";
import { useIdleLogout } from "./useIdleLogout";

/**
 * Signs the user out after IDLE_TIMEOUT_MS without input, on any page, warning a minute ahead.
 * Rendered once at app root.
 */
export function IdleSessionGuard() {
	const { user, logout } = useAuth();
	const enabled =
		user !== null && !(import.meta.env.DEV && import.meta.env.VITE_SKIP_AUTH === "true");

	const onExpire = useCallback(() => {
		logout("inatividade");
		// A full load, so nothing from the signed-in UI survives in memory.
		window.location.replace(loginUrl("inatividade"));
	}, [logout]);

	const { warningSecondsLeft, stayActive } = useIdleLogout(enabled, onExpire);
	return (
		<IdleWarningDialog
			secondsLeft={warningSecondsLeft}
			onStay={stayActive}
			onSignOut={() => logout()}
		/>
	);
}
