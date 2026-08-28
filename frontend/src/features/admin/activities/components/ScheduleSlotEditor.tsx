import { WEEKDAYS } from "@/data/constants";
import { t } from "@/i18n";

interface ScheduleEntry {
	weekday: string;
	startTime: string;
	endTime: string;
}

interface ScheduleSlotEditorProps {
	schedule: ScheduleEntry[];
	onChange: (schedule: ScheduleEntry[]) => void;
}

export function ScheduleSlotEditor({ schedule, onChange }: Readonly<ScheduleSlotEditorProps>) {
	function add() {
		onChange([...schedule, { weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }]);
	}

	function remove(index: number) {
		onChange(schedule.filter((_, i) => i !== index));
	}

	function update(index: number, field: keyof ScheduleEntry, value: string) {
		const updated = [...schedule];
		const current = updated[index];
		if (current) updated[index] = { ...current, [field]: value };
		onChange(updated);
	}

	return (
		<div>
			<div className="mb-2 flex items-center justify-between">
				<span className="text-sm font-medium text-on-surface">
					{t("admin.activities.form.scheduleLabel")}
				</span>
				<button
					type="button"
					onClick={add}
					className="text-xs font-medium text-primary hover:underline cursor-pointer"
				>
					{t("admin.activities.form.scheduleAdd")}
				</button>
			</div>
			<div className="space-y-2">
				{schedule.map((slot, i) => (
					<div
						key={`${slot.weekday}-${slot.startTime}-${slot.endTime}`}
						className="flex items-center gap-2"
					>
						<select
							value={slot.weekday}
							onChange={(e) => update(i, "weekday", e.target.value)}
							className="form-input bg-surface flex-1"
						>
							{WEEKDAYS.map((d) => (
								<option key={d.key} value={d.key}>
									{d.label}
								</option>
							))}
						</select>
						<input
							type="time"
							value={slot.startTime}
							onChange={(e) => update(i, "startTime", e.target.value)}
							className="form-input bg-surface w-28"
						/>
						<span className="text-text-light">—</span>
						<input
							type="time"
							value={slot.endTime}
							onChange={(e) => update(i, "endTime", e.target.value)}
							className="form-input bg-surface w-28"
						/>
						{schedule.length > 1 && (
							<button type="button" onClick={() => remove(i)} className="cursor-pointer">
								🗑️
							</button>
						)}
					</div>
				))}
			</div>
		</div>
	);
}
