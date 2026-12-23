import { ABSENCE_REASONS, type AbsenceReason } from "@/api/coachAttendance";
import { Field } from "@/components/form/Field";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { t } from "@/i18n";

const NOTE_MAX = 500;

interface AbsenceReasonPickerProps {
	/** Unique on the page, so the radio groups don't share a name. */
	readonly group: string;
	readonly value: AbsenceReason | null;
	/** What was written for "Outro". */
	readonly note: string | null;
	readonly onReason: (reason: AbsenceReason) => void;
	readonly onNote: (note: string) => void;
}

/** Why an athlete missed the training: one tap, or a few words under "Outro". */
export function AbsenceReasonPicker({
	group,
	value,
	note,
	onReason,
	onNote,
}: AbsenceReasonPickerProps) {
	return (
		<div className="space-y-3">
			<ChipGroup<AbsenceReason>
				legend={t("coach.presences.why")}
				name={group}
				wrap
				options={ABSENCE_REASONS.map((reason) => ({
					value: reason,
					label: t(`coach.presences.reason.${reason}`),
				}))}
				value={value}
				onChange={onReason}
			/>
			{value === "OTHER" && (
				<Field
					label={t("coach.presences.writeReason")}
					value={note ?? ""}
					onChange={onNote}
					maxLength={NOTE_MAX}
				/>
			)}
		</div>
	);
}
