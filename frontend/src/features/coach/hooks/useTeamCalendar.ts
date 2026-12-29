import { useCallback, useEffect, useState } from "react";
import { fetchCalendar, fetchSeasonSettings, type TeamCalendar } from "@/api/coachCalendar";
import { isConnectionFailure, withinConnectionTime } from "@/api/http";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { addDays } from "../calendar/calendarDates";
import { planSavesSettled } from "../plan/planSaves";

const MARGIN_DAYS = 14;

interface State {
	calendar: TeamCalendar | null;
	loading: boolean;
	error: string | null;
	/** It failed for lack of a connection, not because anything is wrong. */
	offline: boolean;
}

const LOADING: State = { calendar: null, loading: true, error: null, offline: false };

/**
 * A team's whole training season, loaded in one go: the settings first (they say which days the
 * season covers), then every event, blackout and note in that window. `reload` fetches it again
 * after something changed, so every view shows the same, current data.
 */
export function useTeamCalendar(teamId: string) {
	const [state, setState] = useState<State>(LOADING);

	const load = useCallback(
		async (isCurrent: () => boolean) => {
			try {
				// A training just left may still be saving, and its day depends on it.
				await withinConnectionTime(planSavesSettled());
				const settings = await withinConnectionTime(fetchSeasonSettings(teamId));
				const calendar = await withinConnectionTime(
					fetchCalendar(
						teamId,
						addDays(settings.trainingStart, -MARGIN_DAYS),
						addDays(settings.trainingEnd, MARGIN_DAYS),
					),
				);
				if (isCurrent()) setState({ calendar, loading: false, error: null, offline: false });
			} catch (err) {
				if (!isCurrent()) return;
				setState({
					calendar: null,
					loading: false,
					error: errorMessage(err, t("coach.calendar.errorLoad")),
					offline: isConnectionFailure(err),
				});
			}
		},
		[teamId],
	);

	useEffect(() => {
		let current = true;
		setState(LOADING);
		void load(() => current);
		return () => {
			current = false;
		};
	}, [load]);

	const reload = useCallback(() => load(() => true), [load]);

	return { ...state, reload };
}
