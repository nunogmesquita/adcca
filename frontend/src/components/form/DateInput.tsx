import type { InputHTMLAttributes } from "react";
import { DATE_INPUT_MAX, DATE_INPUT_MIN } from "@/utils/dateUtils";

type DateInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

/**
 * A date input that keeps the year to four digits. `min` and `max` can still be set to tighten the
 * range, for example `max={yesterdayIso()}` on a birth date.
 */
export function DateInput({
	min = DATE_INPUT_MIN,
	max = DATE_INPUT_MAX,
	...props
}: DateInputProps) {
	return <input {...props} type="date" min={min} max={max} />;
}
