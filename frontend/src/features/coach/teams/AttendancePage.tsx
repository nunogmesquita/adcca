import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";
import {
	ATTENDANCE_STATUSES,
	type AttendanceRow,
	type AttendanceSheet,
	fetchAttendance,
	fetchGuestCandidates,
	saveAttendance,
	setAttendanceWellness,
} from "@/api/coachAttendance";
import { addMedia, fetchMedia, type MediaLink, removeMedia } from "@/api/coachGameExtras";
import { Alert, Button, LoadingState, ToggleSwitch } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import {
	addGuest,
	addTrial,
	isDirty,
	markAllPresent,
	presentCount,
	removeVisitor,
	toInputs,
	totalLoad,
} from "../attendance/attendanceSheet";
import { lisbonParts } from "../calendar/calendarDates";
import { AttendanceRowCard } from "../components/AttendanceRowCard";
import { dayTitle } from "../components/CalendarAgenda";
import { GuestDialog } from "../components/GuestDialog";
import { HistoryBackLink } from "../components/HistoryBackLink";
import { LoadInfoTip } from "../components/LoadInfoTip";
import { MediaLinksPanel } from "../components/MediaLinksPanel";
import { TrainingTabs } from "../components/TrainingTabs";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const draftKey = (eventId: string) => `adcca-attendance-draft-${eventId}`;

function readDraft(eventId: string): AttendanceRow[] | null {
	try {
		const raw = sessionStorage.getItem(draftKey(eventId));
		return raw ? (JSON.parse(raw) as AttendanceRow[]) : null;
	} catch {
		return null;
	}
}

function writeDraft(eventId: string, rows: AttendanceRow[] | null) {
	try {
		if (rows) sessionStorage.setItem(draftKey(eventId), JSON.stringify(rows));
		else sessionStorage.removeItem(draftKey(eventId));
	} catch {
		// Private windows can refuse storage; the sheet still works, it just isn't remembered.
	}
}

/** Who came to one training: status, effort and (if the team uses it) wellness, per athlete. */
export function AttendancePage() {
	const { teamId } = useTeamContext();
	const features = useTeamFeatures();
	// Sports without effort, shirts or video get just who came, and a note.
	const lean = !features.full;
	const { eventId = "" } = useParams<{ eventId: string }>();
	const [sheet, setSheet] = useState<AttendanceSheet | null>(null);
	const [rows, setRows] = useState<AttendanceRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [justSaved, setJustSaved] = useState(false);
	const [adding, setAdding] = useState(false);
	const [media, setMedia] = useState<MediaLink[]>([]);
	const [asking, setAsking] = useState(false);
	const readOnly = useReadOnly();

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		setError(null);
		fetchAttendance(teamId, eventId)
			.then((loaded) => {
				if (cancelled) return;
				setSheet(loaded);
				setRows(readDraft(eventId) ?? loaded.rows);
			})
			.catch((err) => {
				if (!cancelled)
					setError(err instanceof Error ? err.message : t("coach.attendance.errorLoad"));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, eventId]);

	useEffect(() => {
		if (lean) return;
		// Video links are an extra: the attendance sheet works without them.
		fetchMedia(teamId, eventId)
			.then(setMedia)
			.catch(() => undefined);
	}, [teamId, eventId, lean]);

	const search = useCallback((query: string) => fetchGuestCandidates(teamId, query), [teamId]);

	const change = (next: AttendanceRow[]) => {
		setRows(next);
		setJustSaved(false);
		writeDraft(eventId, sheet && isDirty(next, sheet.rows) ? next : null);
	};

	const save = async () => {
		if (!sheet) return;
		setSaving(true);
		setError(null);
		try {
			const saved = await saveAttendance(teamId, eventId, toInputs(rows));
			setSheet(saved);
			setRows(saved.rows);
			writeDraft(eventId, null);
			setJustSaved(true);
		} catch (err) {
			// fetch throws a TypeError with no signal; the draft stays on this device, and saying so beats "Failed to fetch".
			if (err instanceof TypeError) setError(t("coach.attendance.errorSaveOffline"));
			else setError(err instanceof Error ? err.message : t("coach.attendance.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	/** Turns this training's effort and wellness questions on or off, keeping the rows being filled in. */
	const askWellness = async (enabled: boolean) => {
		if (!sheet) return;
		setAsking(true);
		setError(null);
		try {
			const updated = await setAttendanceWellness(teamId, eventId, enabled);
			setSheet({ ...sheet, wellnessEnabled: updated.wellnessEnabled });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.attendance.errorSave"));
		} finally {
			setAsking(false);
		}
	};

	if (loading) return <LoadingState />;
	if (!sheet) return <Alert>{error ?? t("coach.attendance.errorLoad")}</Alert>;

	const start = lisbonParts(sheet.startsAt);
	const end = lisbonParts(sheet.endsAt);
	const dirty = isDirty(rows, sheet.rows);
	const load = totalLoad(rows);
	// One switch asks this training's effort and, where the escalão uses them, the wellness questions.
	const askLabel = t(features.wellness ? "coach.attendance.ask" : "coach.attendance.askEffort");
	let status = "";
	if (dirty) status = t("coach.attendance.unsaved");
	else if (justSaved) status = t("coach.attendance.saved");
	else if (!sheet.recorded)
		status = t(lean ? "coach.attendance.notRecordedSession" : "coach.attendance.notRecorded");

	return (
		<div className="space-y-5">
			<HistoryBackLink fallback="../planos" />

			<header>
				<h2 className="text-lg font-semibold text-on-surface">
					{t("coach.attendance.title")}
					{!lean &&
						sheet.utNumber != null &&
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
					{!lean && sheet.wellnessEnabled && load > 0 && (
						<span className="inline-flex items-center gap-1">
							{` · ${t("coach.attendance.totalLoad", { load: String(load) })}`}
							<LoadInfoTip />
						</span>
					)}
				</p>
			</header>

			{!lean && <TrainingTabs eventId={eventId} />}

			{error && <Alert>{error}</Alert>}

			{!lean && (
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
						disabled={asking || readOnly}
						onChange={askWellness}
					/>
				</div>
			)}

			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="text-sm text-text-light">{countsLine(rows)}</p>
				{!readOnly && (
					<Button
						variant="outline"
						onClick={() => change(markAllPresent(rows, sheet.durationMinutes))}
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
							lean={lean}
							onChange={(next) => change(rows.map((r, i) => (i === index ? next : r)))}
							onRemove={
								!readOnly && (row.guest || row.trial)
									? () => change(removeVisitor(rows, index))
									: undefined
							}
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

			{!lean && (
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
			)}

			{!readOnly && (
				<div className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0">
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
			)}

			{adding && (
				<GuestDialog
					search={search}
					onAddGuest={(guest) => change(addGuest(rows, guest))}
					onAddTrial={(name) => change(addTrial(rows, name))}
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
