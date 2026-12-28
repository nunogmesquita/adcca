import type { AttendanceStats, OpenInjury } from "@/api/coachPhysical";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { type InjuredDraft, NOTE_MAX } from "../physical/injured";

interface InjuredFieldsProps {
	readonly value: InjuredDraft;
	readonly onChange: (value: InjuredDraft) => void;
	/** The injury on record, to say since when; null when not injured. */
	readonly injury: OpenInjury | null;
	/** False only shows what is on record. */
	readonly editing?: boolean;
	/** Trainings attended; left out while not known. */
	readonly attendance?: AttendanceStats;
	/** False hides the injury from those who may not see it, and leaves the attendance. */
	readonly showInjury?: boolean;
}

/** Whether an athlete is injured, with a short note, and how many trainings they attended. */
export function InjuredFields({
	value,
	onChange,
	injury,
	editing = true,
	attendance,
	showInjury = true,
}: InjuredFieldsProps) {
	return (
		<div className="space-y-3">
			{showInjury && (
				<>
					<div>
						<CheckboxField
							flush
							label={t("coach.physical.injured.label")}
							checked={value.injured}
							editing={editing}
							onChange={(injured) => onChange({ ...value, injured })}
						/>
						{injury && value.injured && (
							<p className="mt-1 text-xs text-text-light">
								{t("coach.physical.injured.since", { date: formatDate(injury.startedOn) })}
							</p>
						)}
					</div>
					{value.injured && (editing || value.note) && (
						<Field
							label={t("coach.physical.injured.note")}
							value={value.note}
							editing={editing}
							maxLength={NOTE_MAX}
							onChange={(note) => onChange({ ...value, note })}
						/>
					)}
				</>
			)}
			{attendance && (
				<p className="text-sm text-on-surface">
					{attendance.percent === null
						? t("coach.physical.injured.noAttendance")
						: t("coach.physical.injured.attendance", {
								percent: String(attendance.percent),
								attended: String(attendance.attended),
								sessions: String(attendance.sessions),
							})}
				</p>
			)}
		</div>
	);
}
