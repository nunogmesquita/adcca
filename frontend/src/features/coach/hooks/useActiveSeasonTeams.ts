import { useEffect, useState } from "react";
import { fetchMyTeams, type MyTeam } from "@/api/coachTeams";
import { ApiError } from "@/api/http";
import { fetchSeasons } from "@/api/seasons";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

const NOT_A_COACH = "NOT_A_COACH";

/** Whether the server said this account has no coach record (see CoachAuthService). */
export function isNotACoach(err: unknown): boolean {
	return err instanceof ApiError && err.code === NOT_A_COACH;
}

function messageOf(err: unknown): string {
	return errorMessage(err, t("coach.myTeams.errorLoad"));
}

interface ActiveSeasonTeams {
	teams: MyTeam[];
	loading: boolean;
	error: string | null;
	/** The account is signed in but not linked to a coach (an admin, for example). */
	notACoach: boolean;
}

/** The coach's teams in the active season, with the failure cases the panel needs to explain. */
export function useActiveSeasonTeams(): ActiveSeasonTeams {
	const [state, setState] = useState<ActiveSeasonTeams>({
		teams: [],
		loading: true,
		error: null,
		notACoach: false,
	});

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const active = (await fetchSeasons()).find((s) => s.active);
				const teams = active ? await fetchMyTeams(active.name) : [];
				if (!cancelled) setState({ teams, loading: false, error: null, notACoach: false });
			} catch (err) {
				if (cancelled) return;
				if (isNotACoach(err)) {
					setState({ teams: [], loading: false, error: null, notACoach: true });
				} else {
					setState({ teams: [], loading: false, error: messageOf(err), notACoach: false });
				}
			}
		})();
		return () => {
			cancelled = true;
		};
	}, []);

	return state;
}
