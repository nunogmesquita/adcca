import { useCallback, useEffect, useState } from "react";
import { fetchSeasonPlan, type SeasonPlan } from "@/api/coachPlan";
import { t } from "@/i18n";

/** A team's season plan and blocks; `reload` fetches them again after something changed. */
export function usePlan(teamId: string) {
	const [plan, setPlan] = useState<SeasonPlan | null>(null);
	const [error, setError] = useState<string | null>(null);

	const reload = useCallback(async () => {
		setPlan(await fetchSeasonPlan(teamId));
	}, [teamId]);

	useEffect(() => {
		let cancelled = false;
		setPlan(null);
		setError(null);
		fetchSeasonPlan(teamId)
			.then((loaded) => !cancelled && setPlan(loaded))
			.catch((err) => {
				if (!cancelled)
					setError(err instanceof Error ? err.message : t("coach.yearPlan.errorLoad"));
			});
		return () => {
			cancelled = true;
		};
	}, [teamId]);

	return { plan, error, reload };
}
