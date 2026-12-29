import { useCallback, useEffect, useState } from "react";
import { fetchSeasonPlan, type SeasonPlan } from "@/api/coachPlan";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

/**
 * A team's season plan and blocks; `reload` fetches them again after something changed. A team that
 * does not plan (`enabled` false) has none: nothing is fetched and the plan stays null.
 */
export function usePlan(teamId: string, enabled = true) {
	const [plan, setPlan] = useState<SeasonPlan | null>(null);
	const [error, setError] = useState<string | null>(null);

	const reload = useCallback(async () => {
		if (enabled) setPlan(await fetchSeasonPlan(teamId));
	}, [teamId, enabled]);

	useEffect(() => {
		let cancelled = false;
		setPlan(null);
		setError(null);
		if (!enabled) return;
		fetchSeasonPlan(teamId)
			.then((loaded) => !cancelled && setPlan(loaded))
			.catch((err) => {
				if (!cancelled) setError(errorMessage(err, t("coach.yearPlan.errorLoad")));
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, enabled]);

	return { plan, error, reload };
}
