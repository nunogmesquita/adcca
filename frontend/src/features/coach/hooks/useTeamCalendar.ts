import { useCallback, useEffect, useState } from "react";
import { fetchCalendar, fetchSeasonSettings, type TeamCalendar } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { addDays } from "../calendar/calendarDates";

const MARGIN_DAYS = 14;

interface State {
	calendar: TeamCalendar | null;
	loading: boolean;
	error: string | null;
}

/**
 * A team's whole training season, loaded in one go: the settings first (they say which days the
 * season covers), then every event, blackout and note in that window. `reload` fetches it again
 * after something changed, so every view shows the same, current data.
 */
export function useTeamCalendar(teamId: string) {
	const [state, setState] = useState<State>({ calendar: null, loading: true, error: null });

	const load = useCallback(
		async (isCurrent: () => boolean) => {
			try {
				const settings = await fetchSeasonSettings(teamId);
				const calendar = await fetchCalendar(
					teamId,
					addDays(settings.trainingStart, -MARGIN_DAYS),
					addDays(settings.trainingEnd, MARGIN_DAYS),
				);
				if (isCurrent()) setState({ calendar, loading: false, error: null });
			} catch (err) {
				if (!isCurrent()) return;
				setState({
					calendar: null,
					loading: false,
					error: err instanceof Error ? err.message : t("coach.calendar.errorLoad"),
				});
			}
		},
		[teamId],
	);

	useEffect(() => {
		let current = true;
		setState({ calendar: null, loading: true, error: null });
		void load(() => current);
		return () => {
			current = false;
		};
	}, [load]);

	const reload = useCallback(() => load(() => true), [load]);

	return { ...state, reload };
}
