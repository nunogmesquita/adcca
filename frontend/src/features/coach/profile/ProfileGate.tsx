import { Navigate, Outlet, useLocation } from "react-router";
import { t } from "@/i18n";
import { useCoachProfile } from "./CoachProfileContext";

export const WELCOME_PATH = "/treinador/boas-vindas";

/**
 * Sends a coach whose profile is not complete to the welcome steps before anything else. An
 * account with no coach record (an admin, say) and a failed load are let through: those pages
 * explain themselves, and a broken profile call must not lock a coach out.
 */
export function ProfileGate() {
	const { status, profile } = useCoachProfile();
	const { pathname } = useLocation();

	if (status === "loading") {
		return <p className="text-sm text-text-light">{t("common.loading")}</p>;
	}

	if (status === "ready" && profile && !profile.profileComplete && pathname !== WELCOME_PATH) {
		return <Navigate to={WELCOME_PATH} replace />;
	}

	return <Outlet />;
}
