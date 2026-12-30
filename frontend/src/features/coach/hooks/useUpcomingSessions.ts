import { type CoachSession, fetchMySessions } from "@/api/coachSessions";
import { useAsync } from "@/hooks/useAsync";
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
	const { data, status, error } = useAsync(
		() => fetchMySessions(today, addDays(today, DAYS_AHEAD)),
		[today],
		enabled,
	);
	return {
		sessions: data,
		error: status === "error" ? errorMessage(error, t("coach.dashboard.sessionsError")) : null,
		today,
	};
}
