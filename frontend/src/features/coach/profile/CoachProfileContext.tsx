import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { type CoachProfile, fetchMyProfile } from "@/api/coachProfile";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { isNotACoach } from "../hooks/useActiveSeasonTeams";

type Status = "loading" | "ready" | "not-a-coach" | "error";

interface CoachProfileValue {
	status: Status;
	profile: CoachProfile | null;
	error: string | null;
	/** Replace the profile after saving, so every screen shows the new data. */
	setProfile: (profile: CoachProfile) => void;
	/** Fetch it again, for example after a document was uploaded. */
	reload: () => Promise<void>;
}

const CoachProfileContext = createContext<CoachProfileValue | null>(null);

/**
 * Loads the signed-in coach's profile once for the whole coach panel. Opening it also activates
 * the account on the server, so the admin can see the coach has signed in.
 */
export function CoachProfileProvider({ children }: Readonly<{ children: ReactNode }>) {
	const [state, setState] = useState<Pick<CoachProfileValue, "status" | "profile" | "error">>({
		status: "loading",
		profile: null,
		error: null,
	});

	const load = useCallback(async (isCurrent: () => boolean) => {
		try {
			const profile = await fetchMyProfile();
			if (isCurrent()) setState({ status: "ready", profile, error: null });
		} catch (err) {
			if (!isCurrent()) return;
			if (isNotACoach(err)) {
				setState({ status: "not-a-coach", profile: null, error: null });
			} else {
				const message = errorMessage(err, t("coach.profile.errorLoad"));
				setState({ status: "error", profile: null, error: message });
			}
		}
	}, []);

	useEffect(() => {
		let current = true;
		load(() => current);
		return () => {
			current = false;
		};
	}, [load]);

	const setProfile = useCallback((profile: CoachProfile) => {
		setState({ status: "ready", profile, error: null });
	}, []);

	const reload = useCallback(() => load(() => true), [load]);

	const value = useMemo(() => ({ ...state, setProfile, reload }), [state, setProfile, reload]);

	return <CoachProfileContext.Provider value={value}>{children}</CoachProfileContext.Provider>;
}

export function useCoachProfile(): CoachProfileValue {
	const ctx = useContext(CoachProfileContext);
	if (!ctx) throw new Error("useCoachProfile must be used within a CoachProfileProvider");
	return ctx;
}
