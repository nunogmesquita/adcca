import { useState } from "react";
import { type AttendanceRow, type AttendanceSheet, trained } from "@/api/coachAttendance";
import { Alert, Button, EmptyState, Icon, LoadError, LoadingState } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { addVisitors, isVisitor, presentCount } from "../attendance/attendanceSheet";
import {
	type AttendanceApi,
	COACH_ATTENDANCE,
	useAttendanceRows,
} from "../attendance/useAttendanceRows";
import { GuestDialog } from "./GuestDialog";
import { PresenceRow } from "./PresenceRow";

interface PresenceSheetProps {
	readonly teamId: string;
	/** The training; give the sheet a key with it, so another day starts afresh. */
	readonly eventId: string;
	/** Attendance was saved: the day's count changed. */
	readonly onSaved: () => void;
	/** The coach's own endpoints by default. Keep it the same object between renders. */
	readonly api?: AttendanceApi;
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

/** Marks left unsaved are asked about again: who missed it with no reason given. */
function unanswered(rows: readonly AttendanceRow[]): string[] {
	return rows.flatMap((row, i) =>
		trained(row.status) || row.absenceReason ? [] : [rowKey(row, i)],
	);
}

/**
 * The simple attendance sheet: everyone starts present, the coach taps who missed it and why, and
 * saves once. Marks not saved yet stay on the device.
 */
export function PresenceSheet({
	teamId,
	eventId,
	onSaved,
	api = COACH_ATTENDANCE,
}: PresenceSheetProps) {
	const loaded = useAsync(() => api.fetchAttendance(teamId, eventId), [api, teamId, eventId]);

	if (loaded.status === "loading") return <LoadingState />;
	if (loaded.status === "error") {
		return (
			<LoadError
				message={errorMessage(loaded.error, t("coach.attendance.errorLoad"))}
				onRetry={loaded.reload}
			/>
		);
	}
	return <LoadedSheet teamId={teamId} loaded={loaded.data} onSaved={onSaved} api={api} />;
}

function LoadedSheet({
	teamId,
	loaded,
	onSaved,
	api,
}: Readonly<{
	teamId: string;
	loaded: AttendanceSheet;
	onSaved: () => void;
	api: AttendanceApi;
}>) {
	const readOnly = useReadOnly();
	const attendance = useAttendanceRows(teamId, loaded, api);
	const { sheet, rows, dirty, saving, error } = attendance;
	const [asking, setAsking] = useState<ReadonlySet<string>>(
		() => new Set(dirty ? unanswered(rows) : []),
	);
	const [adding, setAdding] = useState(false);
	const saved = sheet.recorded && !dirty;

	const ask = (key: string, open: boolean) => {
		const next = new Set(asking);
		if (open) next.add(key);
		else next.delete(key);
		setAsking(next);
	};
	const save = async () => {
		if (!(await attendance.save())) return;
		setAsking(new Set());
		onSaved();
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
								onChange={readOnly ? undefined : (next) => attendance.changeRow(index, next)}
								onRemove={
									!readOnly && isVisitor(row) ? () => attendance.removeRow(index) : undefined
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
					search={attendance.searchGuests}
					onAdd={(guests, trialNames) => attendance.change(addVisitors(rows, guests, trialNames))}
					onClose={() => setAdding(false)}
				/>
			)}
		</div>
	);
}
