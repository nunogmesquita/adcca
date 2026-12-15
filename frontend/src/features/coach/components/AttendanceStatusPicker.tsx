import { useState } from "react";
import type { AttendanceStatus } from "@/api/coachAttendance";
import { Icon } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { type StatusTone, TONE_CLASSES } from "@/components/ui/status";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";

const TONE: Record<AttendanceStatus, StatusTone> = {
	PRESENT: "success",
	ABSENT: "danger",
	EXCUSED: "warning",
	LATE: "warning",
	INJURED: "neutral",
};

interface AttendanceStatusPickerProps {
	/** Whose status it is, for the labels. */
	readonly name: string;
	/** Unique on the page, so the radio groups don't share a name. */
	readonly group: string;
	readonly options: readonly AttendanceStatus[];
	readonly value: AttendanceStatus;
	readonly onChange: (status: AttendanceStatus) => void;
}

/**
 * One athlete's status. Wide screens show every choice in a row, one click each; phones show the
 * status as a coloured pill that opens a sheet with the choices, so each row stays one line.
 */
export function AttendanceStatusPicker({
	name,
	group,
	options,
	value,
	onChange,
}: AttendanceStatusPickerProps) {
	const phone = useIsPhone();
	const [open, setOpen] = useState(false);
	const legend = t("coach.attendance.statusFor", { name });

	if (!phone) {
		return (
			<SegmentedControl<AttendanceStatus>
				legend={legend}
				name={group}
				fill={false}
				options={options.map((status) => ({
					value: status,
					label: t(`coach.attendance.statusShort.${status}`),
				}))}
				value={value}
				onChange={onChange}
			/>
		);
	}

	return (
		<>
			<button
				type="button"
				onClick={() => setOpen(true)}
				aria-label={`${legend}: ${t(`coach.attendance.status.${value}`)}`}
				className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full pl-3 pr-2 text-sm font-semibold ${TONE_CLASSES[TONE[value]]}`}
			>
				{t(`coach.attendance.statusShort.${value}`)}
				<Icon name="expand_more" size={18} />
			</button>
			<Dialog open={open} onClose={() => setOpen(false)} title={legend}>
				<ul className="space-y-2">
					{options.map((status) => (
						<li key={status}>
							<button
								type="button"
								aria-pressed={status === value}
								onClick={() => {
									onChange(status);
									setOpen(false);
								}}
								className={`flex min-h-12 w-full cursor-pointer items-center justify-between rounded-lg border px-4 text-left font-semibold ${
									status === value
										? `border-transparent ${TONE_CLASSES[TONE[status]]}`
										: "border-border text-on-surface"
								}`}
							>
								{t(`coach.attendance.status.${status}`)}
								{status === value && <Icon name="check" size={20} />}
							</button>
						</li>
					))}
				</ul>
			</Dialog>
		</>
	);
}
