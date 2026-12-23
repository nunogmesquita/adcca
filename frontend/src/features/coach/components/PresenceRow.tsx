import { Link } from "react-router";
import { type AttendanceRow, trained } from "@/api/coachAttendance";
import { Avatar } from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { IconButton } from "@/components/ui/IconButton";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";
import { shortName } from "@/utils/shortName";
import { markMissed, markPresent, withReason } from "../attendance/attendanceSheet";
import { AbsenceReasonPicker } from "./AbsenceReasonPicker";
import { PresenceToggle } from "./PresenceToggle";

interface PresenceRowProps {
	readonly row: AttendanceRow;
	/** Unique on the page, so the radio groups don't share a name. */
	readonly group: string;
	/** Shows the reasons under the row, for someone just marked as missing. */
	readonly asking: boolean;
	/** Opens the reasons, or closes them. */
	readonly onAsk: (asking: boolean) => void;
	/** Left out when the sheet is only for reading. */
	readonly onChange?: (row: AttendanceRow) => void;
	/** Only guests and trial children can be taken off the sheet. */
	readonly onRemove?: () => void;
}

/** What the line under the name says: present, or why they missed it. */
function presenceText(row: AttendanceRow): string {
	if (row.status === "LATE" || row.status === "INJURED")
		return t(`coach.attendance.status.${row.status}`);
	if (row.status === "PRESENT") return t("coach.presences.present");
	if (row.absenceReason) {
		const written = row.absenceReason === "OTHER" ? row.note?.trim() : null;
		return t("coach.presences.missedWhy", {
			reason: written || t(`coach.presences.reason.${row.absenceReason}`).toLowerCase(),
		});
	}
	return t(
		row.status === "EXCUSED" ? "coach.presences.missedJustified" : "coach.presences.missedNoReason",
	);
}

/** One athlete on the simple sheet: who, came or not, and why not. */
export function PresenceRow({ row, group, asking, onAsk, onChange, onRemove }: PresenceRowProps) {
	const base = usePanelBase();
	const present = trained(row.status);
	const name = shortName(row.name);
	// A note from before the reasons, or beside one, still shows; "Outro" has it on its line already.
	const note = row.absenceReason === "OTHER" ? null : row.note;

	return (
		<li className="px-3 py-2 md:px-4">
			<div className="flex items-center gap-3">
				<Avatar initial={initials(row.name)} photoUrl={row.photoUrl} alt="" size="xs" />
				<div className="min-w-0 flex-1">
					<p className="flex min-w-0 flex-wrap items-center gap-x-2">
						{row.athleteId && !row.guest ? (
							<Link
								to={`${base}/atletas/${row.athleteId}`}
								className="truncate font-semibold text-on-surface hover:text-primary hover:underline"
							>
								{name}
							</Link>
						) : (
							<span className="truncate font-semibold text-on-surface">{name}</span>
						)}
						{row.guest && <Badge variant="blue">{t("coach.attendance.guest")}</Badge>}
						{row.trial && <Badge variant="navy">{t("coach.attendance.trial")}</Badge>}
					</p>
					<p className={`text-sm ${present ? "text-text-light" : "text-status-danger-text"}`}>
						{presenceText(row)}
					</p>
					{note && <p className="text-xs text-text-light">{note}</p>}
				</div>
				{onRemove && (
					<IconButton
						icon="person_remove"
						label={t("coach.attendance.removeRow", { name: row.name })}
						tone="danger"
						size="md"
						onClick={onRemove}
					/>
				)}
				{onChange && (
					<PresenceToggle
						name={name}
						present={present}
						onPresent={() => {
							onChange(markPresent(row));
							onAsk(false);
						}}
						onMissed={() => {
							onChange(markMissed(row));
							// Tapped again on someone already missing, it opens or closes the reasons.
							onAsk(present || !asking);
						}}
					/>
				)}
			</div>
			{onChange && !present && asking && (
				<div className="pb-2 pt-3 md:pl-12">
					<AbsenceReasonPicker
						group={group}
						value={row.absenceReason ?? null}
						note={row.note}
						onReason={(reason) => onChange(withReason(row, reason))}
						onNote={(text) => onChange({ ...row, note: text })}
					/>
				</div>
			)}
		</li>
	);
}
