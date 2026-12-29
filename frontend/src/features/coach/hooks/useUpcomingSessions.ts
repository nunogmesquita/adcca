import { useEffect, useState } from "react";
import { type CoachSession, fetchMySessions } from "@/api/coachSessions";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { addDays } from "../calendar/calendarDates";

const DAYS_AHEAD = 7;

/** The coach's events from today through the next week; null while loading or when [enabled] is off. */
export function useUpcomingSessions(enabled: boolean): {
	sessions: CoachSession[] | null;
	error: string | null;
	today: string;
} {
	const today = todayIso();
	const [sessions, setSessions] = useState<CoachSession[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!enabled) return;
		let cancelled = false;
		setError(null);
		fetchMySessions(today, addDays(today, DAYS_AHEAD))
			.then((list) => {
				if (!cancelled) setSessions(list);
			})
			.catch((err) => {
				if (!cancelled) setError(errorMessage(err, t("coach.dashboard.sessionsError")));
			});
		return () => {
			cancelled = true;
		};
	}, [enabled, today]);

	return { sessions, error, today };
}
