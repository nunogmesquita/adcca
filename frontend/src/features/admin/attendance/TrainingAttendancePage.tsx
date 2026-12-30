import { useLocation, useParams } from "react-router";
import {
	fetchAdminAttendance,
	fetchAdminGuestCandidates,
	fetchTraining,
	saveAdminAttendance,
} from "@/api/adminAttendance";
import { Alert, BackLink, LoadingState, PageHeader } from "@/components/ui";
import type { AttendanceApi } from "@/features/coach/attendance/useAttendanceRows";
import { lisbonParts } from "@/features/coach/calendar/calendarDates";
import { PresenceSheet } from "@/features/coach/components/PresenceSheet";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { dayTitle, todayIso } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";

const ADMIN_API: AttendanceApi = {
	fetchAttendance: fetchAdminAttendance,
	saveAttendance: saveAdminAttendance,
	fetchGuestCandidates: fetchAdminGuestCandidates,
};

const nothing = () => {};

/** Who came to one training of any team: the coaches' simple sheet, for the admin to fill or correct. */
export function TrainingAttendancePage() {
	const { teamId = "", eventId = "" } = useParams<{ teamId: string; eventId: string }>();
	const { state } = useLocation() as { state: { from?: string } | null };
	const training = useAsync(() => fetchTraining(teamId, eventId), [teamId, eventId]);

	return (
		<div className="space-y-4">
			<BackLink to={`/admin/presencas${state?.from ?? ""}`}>{t("admin.attendance.title")}</BackLink>
			{training.status === "loading" && <LoadingState />}
			{training.status === "error" && (
				<Alert>{errorMessage(training.error, t("coach.attendance.errorLoad"))}</Alert>
			)}
			{training.data && (
				<>
					<PageHeader
						title={training.data.teamName}
						subtitle={[
							training.data.sport,
							dayTitle(lisbonParts(training.data.startsAt).date),
							t("coach.presences.when", {
								start: lisbonParts(training.data.startsAt).time,
								end: lisbonParts(training.data.endsAt).time,
							}),
							training.data.location,
						]
							.filter(Boolean)
							.join(", ")}
					/>
					{lisbonParts(training.data.startsAt).date > todayIso() ? (
						<div className="border border-border bg-surface p-4">
							<p className="font-semibold text-on-surface">{t("coach.presences.notYet")}</p>
							<p className="mt-1 text-sm text-text-light">{t("admin.attendance.notYetHint")}</p>
						</div>
					) : (
						<PresenceSheet
							key={eventId}
							teamId={teamId}
							eventId={eventId}
							onSaved={nothing}
							api={ADMIN_API}
						/>
					)}
				</>
			)}
		</div>
	);
}
