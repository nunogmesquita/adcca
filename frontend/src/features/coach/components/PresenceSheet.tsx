import { useCallback, useEffect, useState } from "react";
import {
	type AttendanceRow,
	type AttendanceSheet,
	fetchAttendance,
	fetchGuestCandidates,
	saveAttendance,
	trained,
} from "@/api/coachAttendance";
import { Alert, Button, EmptyState, Icon, LoadingState } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { readDraft, writeDraft } from "../attendance/attendanceDraft";
import {
	addVisitors,
	isDirty,
	presentCount,
	removeVisitor,
	toInputs,
} from "../attendance/attendanceSheet";
import { GuestDialog } from "./GuestDialog";
import { PresenceRow } from "./PresenceRow";

/** Where the sheet reads from and saves to: a coach's own teams, or any team for the admin. */
export interface PresenceApi {
	readonly fetchAttendance: typeof fetchAttendance;
	readonly saveAttendance: typeof saveAttendance;
	readonly fetchGuestCandidates: typeof fetchGuestCandidates;
}

const COACH_API: PresenceApi = { fetchAttendance, saveAttendance, fetchGuestCandidates };

interface PresenceSheetProps {
	readonly teamId: string;
	/** The training; give the sheet a key with it, so another day starts afresh. */
	readonly eventId: string;
	/** Attendance was saved: the day's count changed. */
	readonly onSaved: () => void;
	/** The coach's own endpoints by default. Keep it the same object between renders. */
	readonly api?: PresenceApi;
}

const rowKey = (row: AttendanceRow, index: number) => row.athleteId ?? `trial-${row.name}-${index}`;

/** "10 presentes, 2 faltas". */
function countLine(rows: readonly AttendanceRow[]): string {
	const present = presentCount(rows);
	const missed = rows.length - present;
	return [
		present === 1
			? t("coach.presences.countPresentOne")
			: t("coach.presences.countPresent", { count: String(present) }),
		missed === 1
			? t("coach.presences.countMissedOne")
			: t("coach.presences.countMissed", { count: String(missed) }),
	].join(", ");
}

/**
 * The simple attendance sheet: everyone starts present, the coach taps who missed it and why, and
 * saves once. Marks not saved yet stay on the device.
 */
export function PresenceSheet({ teamId, eventId, onSaved, api = COACH_API }: PresenceSheetProps) {
	const readOnly = useReadOnly();
	const [sheet, setSheet] = useState<AttendanceSheet | null>(null);
	const [rows, setRows] = useState<AttendanceRow[]>([]);
	const [asking, setAsking] = useState<ReadonlySet<string>>(new Set());
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [adding, setAdding] = useState(false);

	useEffect(() => {
		let cancelled = false;
		api
			.fetchAttendance(teamId, eventId)
			.then((loaded) => {
				if (cancelled) return;
				const draft = readDraft(eventId);
				setSheet(loaded);
				setRows(draft ?? loaded.rows);
				// Marks left unsaved: those still without a reason are asked again.
				if (draft) {
					const open = draft
						.map((row, i) => [row, rowKey(row, i)] as const)
						.filter(([row]) => !trained(row.status) && !row.absenceReason);
					setAsking(new Set(open.map(([, key]) => key)));
				}
			})
			.catch((err) => {
				if (!cancelled) setError(errorMessage(err, t("coach.attendance.errorLoad")));
			});
		return () => {
			cancelled = true;
		};
	}, [api, teamId, eventId]);

	const search = useCallback(
		(query: string) => api.fetchGuestCandidates(teamId, query),
		[api, teamId],
	);

	if (!sheet) return error ? <Alert>{error}</Alert> : <LoadingState />;

	const dirty = isDirty(rows, sheet.rows);
	const saved = sheet.recorded && !dirty;

	const change = (next: AttendanceRow[]) => {
		setRows(next);
		writeDraft(eventId, isDirty(next, sheet.rows) ? next : null);
	};
	const ask = (key: string, open: boolean) => {
		const next = new Set(asking);
		if (open) next.add(key);
		else next.delete(key);
		setAsking(next);
	};
	const save = async () => {
		setSaving(true);
		setError(null);
		try {
			const stored = await api.saveAttendance(teamId, eventId, toInputs(rows));
			setSheet(stored);
			setRows(stored.rows);
			setAsking(new Set());
			writeDraft(eventId, null);
			onSaved();
		} catch (err) {
			// fetch throws a TypeError with no signal; the marks stay on this device, and it says so.
			if (err instanceof TypeError) setError(t("coach.attendance.errorSaveOffline"));
			else setError(errorMessage(err, t("coach.attendance.errorSave")));
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="space-y-3">
			{!readOnly && rows.length > 0 && (
				<p className="text-sm text-on-surface-variant">{t("coach.presences.hint")}</p>
			)}
			{rows.length === 0 ? (
				<EmptyState variant="card" message={t("coach.presences.noAthletes")} />
			) : (
				<ul className="divide-y divide-border border border-border bg-surface">
					{rows.map((row, index) => {
						const key = rowKey(row, index);
						return (
							<PresenceRow
								key={key}
								row={row}
								group={`reason-${index}`}
								asking={asking.has(key)}
								onAsk={(open) => ask(key, open)}
								onChange={
									readOnly
										? undefined
										: (next) => change(rows.map((r, i) => (i === index ? next : r)))
								}
								onRemove={
									!readOnly && (row.guest || row.trial)
										? () => change(removeVisitor(rows, index))
										: undefined
								}
							/>
						);
					})}
				</ul>
			)}

			{!readOnly && (
				<Button variant="link" onClick={() => setAdding(true)} className="min-h-11">
					<Icon name="add" />
					{t("coach.presences.add")}
				</Button>
			)}

			{!readOnly && rows.length > 0 && (
				<div
					data-bottom-bar
					className="sticky bottom-16 z-10 -mx-4 space-y-2 border-t border-border bg-surface px-4 py-3 md:bottom-0"
				>
					{/* Beside the button, so it is seen however far down the list the coach is. */}
					{error && <Alert>{error}</Alert>}
					<div className="flex items-center justify-between gap-3">
						<p role="status" className="leading-tight">
							<b className="block text-on-surface">{countLine(rows)}</b>
							<span className="text-sm text-text-light">
								{t(saved ? "coach.presences.stateSaved" : "coach.presences.stateUnsaved")}
							</span>
						</p>
						<Button
							size="lg"
							onClick={save}
							loading={saving}
							loadingText={t("common.saving")}
							// Not saved yet, it saves as it is: on most days everyone came.
							disabled={saving || saved}
						>
							{t(saved ? "coach.presences.saved" : "coach.presences.save")}
						</Button>
					</div>
				</div>
			)}

			{adding && (
				<GuestDialog
					search={search}
					onAdd={(guests, trialNames) => change(addVisitors(rows, guests, trialNames))}
					onClose={() => setAdding(false)}
				/>
			)}
		</div>
	);
}
