import { CheckboxField, Field } from "@/components/form";
import { t } from "@/i18n";

/** Whether something new repeats every week, and the last day it does. */
export interface Repeat {
	readonly on: boolean;
	readonly until: string;
}

/** Why the repeat can't be saved as it is, for an event on [date]; null when it can. */
export function repeatProblem({ on, until }: Repeat, date: string): "missing" | "before" | null {
	if (!on) return null;
	if (!until) return "missing";
	return date !== "" && until < date ? "before" : null;
}

interface RepeatWeeklyProps {
	readonly repeat: Repeat;
	/** The day of the first one. */
	readonly date: string;
	readonly onChange: (repeat: Repeat) => void;
}

/** Asks whether to repeat every week and, if so, until when. */
export function RepeatWeekly({ repeat, date, onChange }: RepeatWeeklyProps) {
	return (
		<>
			<CheckboxField
				label={t("coach.calendar.repeatWeekly")}
				checked={repeat.on}
				onChange={(on) => onChange({ ...repeat, on })}
			/>
			{repeat.on && (
				<Field
					label={t("coach.calendar.repeatUntil")}
					type="date"
					value={repeat.until}
					min={date}
					onChange={(until) => onChange({ ...repeat, until })}
					required
				/>
			)}
			{repeatProblem(repeat, date) === "before" && (
				<p role="alert" className="text-xs text-status-danger-text">
					{t("coach.calendar.repeatUntilBefore")}
				</p>
			)}
		</>
	);
}
