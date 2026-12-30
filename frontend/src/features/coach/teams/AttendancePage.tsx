import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router";
import {
	ATTENDANCE_STATUSES,
	type AttendanceRow,
	type AttendanceSheet,
	fetchAttendance,
	setAttendanceWellness,
} from "@/api/coachAttendance";
import { addMedia, fetchMedia, type MediaLink, removeMedia } from "@/api/coachGameExtras";
import { Alert, Button, LoadError, LoadingState, ToggleSwitch } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import {
	addVisitors,
	isVisitor,
	markAllPresent,
	presentCount,
	totalLoad,
} from "../attendance/attendanceSheet";
import { useAttendanceRows } from "../attendance/useAttendanceRows";
import { lisbonParts } from "../calendar/calendarDates";
import { AttendanceRowCard } from "../components/AttendanceRowCard";
import { GuestDialog } from "../components/GuestDialog";
import { HistoryBackLink } from "../components/HistoryBackLink";
import { LoadInfoTip } from "../components/LoadInfoTip";
import { MediaLinksPanel } from "../components/MediaLinksPanel";
import { TrainingTabs } from "../components/TrainingTabs";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/**
 * Who came to one training of a Futsal or Voleibol team: status, effort and (if the team uses it)
 * wellness, per athlete. The other sports have the simple sheet of PresencesPage.
 */
export function AttendancePage() {
	const { teamId } = useTeamContext();
	const { eventId = "" } = useParams<{ eventId: string }>();
	const loaded = useAsync(
		() => fetchAttendance(teamId, eventId),
		[teamId, eventId],
		eventId !== "",
	);

	if (!eventId) return <Navigate to="../planos" replace />;
	if (loaded.status === "loading") return <LoadingState />;
	if (loaded.status === "error") {
		return (
			<LoadError
				message={errorMessage(loaded.error, t("coach.attendance.errorLoad"))}
				onRetry={loaded.reload}
			/>
		);
	}
	return <LoadedAttendance loaded={loaded.data} />;
}

function LoadedAttendance({ loaded }: Readonly<{ loaded: AttendanceSheet }>) {
	const { teamId } = useTeamContext();
	const { eventId } = loaded;
	const features = useTeamFeatures();
	const attendance = useAttendanceRows(teamId, loaded);
	const { sheet, rows, dirty, saving, error } = attendance;
	const [justSaved, setJustSaved] = useState(false);
	const [adding, setAdding] = useState(false);
	const [media, setMedia] = useState<MediaLink[]>([]);
	const asking = useAction(t("coach.attendance.errorSave"));
	const readOnly = useReadOnly();

	useEffect(() => {
		// Video links are an extra: the attendance sheet works without them.
		fetchMedia(teamId, eventId)
			.then(setMedia)
			.catch(() => undefined);
	}, [teamId, eventId]);

	const save = async () => {
		if (await attendance.save()) setJustSaved(true);
	};

	/** Turns this training's effort and wellness questions on or off, keeping the rows being filled in. */
	const askWellness = (enabled: boolean) =>
		asking.run(async () => {
			const { wellnessEnabled } = await setAttendanceWellness(teamId, eventId, enabled);
			attendance.setSheet({ ...sheet, wellnessEnabled });
		});

	const start = lisbonParts(sheet.startsAt);
	const end = lisbonParts(sheet.endsAt);
	const load = totalLoad(rows);
	// One switch asks this training's effort and, where the escalão uses them, the wellness questions.
	const askLabel = t(features.wellness ? "coach.attendance.ask" : "coach.attendance.askEffort");
	let status = "";
	if (dirty) status = t("coach.attendance.unsaved");
	else if (justSaved) status = t("coach.attendance.saved");
	else if (!sheet.recorded) status = t("coach.attendance.notRecorded");

	return (
		<div className="space-y-5">
			<HistoryBackLink fallback="../planos" />

			<header>
				<h2 className="text-lg font-semibold text-on-surface">
					{t("coach.attendance.title")}
					{sheet.utNumber != null &&
						` · ${t("coach.calendar.utLabel", { number: String(sheet.utNumber) })}`}
				</h2>
				<p className="mt-1 text-sm text-text-light first-letter:uppercase">
					{t("coach.attendance.sessionLine", {
						day: dayTitle(start.date),
						start: start.time,
						end: end.time,
						minutes: String(sheet.durationMinutes),
					})}
				</p>
				<p className="mt-1 text-sm text-on-surface">
					{t("coach.attendance.summary", {
						present: String(presentCount(rows)),
						total: String(rows.length),
					})}
					{sheet.wellnessEnabled && load > 0 && (
						<span className="inline-flex items-center gap-1">
							{` · ${t("coach.attendance.totalLoad", { load: String(load) })}`}
							<LoadInfoTip />
						</span>
					)}
				</p>
			</header>

			<TrainingTabs eventId={eventId} />

			<div className="flex items-start justify-between gap-4 border border-border bg-surface p-3">
				<div>
					<p className="text-sm font-medium text-on-surface">{askLabel}</p>
					<p className="text-xs text-text-light">
						{t(features.wellness ? "coach.attendance.askHint" : "coach.attendance.askEffortHint")}
					</p>
				</div>
				<ToggleSwitch
					size="md"
					aria-label={askLabel}
					checked={sheet.wellnessEnabled}
					disabled={asking.busy || readOnly}
					onChange={askWellness}
				/>
			</div>
			{asking.error && <Alert>{asking.error}</Alert>}

			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="text-sm text-text-light">{countsLine(rows)}</p>
				{!readOnly && (
					<Button
						variant="outline"
						onClick={() => attendance.change(markAllPresent(rows, sheet.durationMinutes))}
						disabled={rows.every((r) => r.status === "PRESENT")}
					>
						{t("coach.attendance.markAllPresent")}
					</Button>
				)}
			</div>

			{/* Read-only: the sheet shows as it was taken, every control off. */}
			<fieldset disabled={readOnly} className="min-w-0">
				<ul className="divide-y divide-border rounded-xl border border-border bg-surface">
					{rows.map((row, index) => (
						<AttendanceRowCard
							key={row.athleteId ?? `trial-${row.name}-${index}`}
							row={row}
							index={index}
							minutes={sheet.durationMinutes}
							effortEnabled={sheet.wellnessEnabled}
							wellnessEnabled={sheet.wellnessEnabled && features.wellness}
							onChange={(next) => attendance.changeRow(index, next)}
							onRemove={!readOnly && isVisitor(row) ? () => attendance.removeRow(index) : undefined}
						/>
					))}
				</ul>
			</fieldset>

			{!readOnly && (
				<div className="flex flex-wrap gap-2">
					<Button variant="outline" onClick={() => setAdding(true)}>
						{t("coach.attendance.addGuest")}
					</Button>
				</div>
			)}

			<MediaLinksPanel
				links={media}
				onAdd={async (input) => {
					const created = await addMedia(teamId, eventId, input);
					setMedia((list) => [...list, created]);
				}}
				onRemove={async (id) => {
					await removeMedia(teamId, eventId, id);
					setMedia((list) => list.filter((l) => l.id !== id));
				}}
			/>

			{!readOnly && (
				<div
					data-bottom-bar
					className="sticky bottom-16 z-10 -mx-4 space-y-2 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0"
				>
					{/* Beside the button, so it is seen however far down the list the coach is. */}
					{error && <Alert>{error}</Alert>}
					<div className="flex flex-wrap items-center justify-between gap-3">
						<p role="status" className="text-sm text-text-light">
							{status}
						</p>
						<Button
							onClick={save}
							loading={saving}
							loadingText={t("common.saving")}
							// An unrecorded sheet saves as suggested: most days everyone came and nothing needs changing.
							disabled={saving || (!dirty && sheet.recorded)}
						>
							{t("coach.attendance.save")}
						</Button>
					</div>
				</div>
			)}

			{adding && (
				<GuestDialog
					search={attendance.searchGuests}
					onAdd={(guests, trialNames) => attendance.change(addVisitors(rows, guests, trialNames))}
					onClose={() => setAdding(false)}
				/>
			)}
		</div>
	);
}

/** "18 presentes · 2 faltas · 1 tarde": how many of each status, in the order of the choices. */
function countsLine(rows: readonly AttendanceRow[]): string {
	return ATTENDANCE_STATUSES.map(
		(status) => [status, rows.filter((r) => r.status === status).length] as const,
	)
		.filter(([, count]) => count > 0)
		.map(([status, count]) =>
			count === 1
				? t(`coach.attendance.countOne.${status}`)
				: t(`coach.attendance.count.${status}`, { count: String(count) }),
		)
		.join(" · ");
}
