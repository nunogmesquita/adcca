import { WEEKDAYS, weekdayShortLabel } from "@/data/constants";
import { t } from "@/i18n";
import { newScheduleEntry, type ScheduleEntry } from "../scheduleEntries";

interface ScheduleSlotEditorProps {
	schedule: ScheduleEntry[];
	onChange: (schedule: ScheduleEntry[]) => void;
}

export function ScheduleSlotEditor({ schedule, onChange }: Readonly<ScheduleSlotEditorProps>) {
	function add() {
		onChange([
			...schedule,
			newScheduleEntry({ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }),
		]);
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
			{schedule.length === 0 && (
				<p
					role="alert"
					className="rounded-lg border border-dashed border-status-danger-text/40 p-3 text-sm text-status-danger-text"
				>
					{t("admin.activities.form.scheduleRequired")}
				</p>
			)}
			<div className="space-y-3">
				{schedule.map((slot, i) => (
					<div key={slot.uid} className="space-y-2 rounded-lg border border-border p-3">
						{/* Every day is one tap away and stays readable at phone width, unlike a dropdown. */}
						<div
							role="radiogroup"
							aria-label={t("admin.activities.form.scheduleWeekday")}
							className="grid grid-cols-5 gap-1.5"
						>
							{WEEKDAYS.map((d) => (
								<label key={d.key} className="cursor-pointer">
									<input
										type="radio"
										name={`weekday-${slot.uid}`}
										value={d.key}
										checked={slot.weekday === d.key}
										onChange={() => update(i, "weekday", d.key)}
										aria-label={d.label}
										className="peer sr-only"
									/>
									<span className="flex min-h-11 items-center justify-center border border-outline bg-surface text-sm text-on-surface transition-colors hover:border-on-surface peer-checked:border-on-surface peer-checked:bg-on-surface peer-checked:text-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
										{weekdayShortLabel(d.key)}
									</span>
								</label>
							))}
						</div>
						<div className="flex items-center gap-1.5">
							<input
								type="time"
								value={slot.startTime}
								onChange={(e) => update(i, "startTime", e.target.value)}
								aria-label={t("admin.activities.form.scheduleStart")}
								className="form-input bg-surface min-w-0 flex-1 px-2"
							/>
							<span className="text-text-light" aria-hidden="true">
								—
							</span>
							<input
								type="time"
								value={slot.endTime}
								onChange={(e) => update(i, "endTime", e.target.value)}
								aria-label={t("admin.activities.form.scheduleEnd")}
								className="form-input bg-surface min-w-0 flex-1 px-2"
							/>
							{schedule.length > 1 && (
								<button
									type="button"
									onClick={() => remove(i)}
									aria-label={t("admin.activities.form.scheduleRemove")}
									className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border border-outline text-status-danger-text transition-colors hover:bg-status-danger-bg"
								>
									<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
										delete
									</span>
								</button>
							)}
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
