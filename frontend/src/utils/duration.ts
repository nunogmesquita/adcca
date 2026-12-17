const SECONDS_PER_MINUTE = 60;

/**
 * A duration as a coach types it: "4" is 4 minutes, "0:30" is 30 seconds, "1:30" a minute and a half.
 * Null when empty, NaN when it cannot be read.
 */
export function parseDuration(text: string): number | null {
	const value = text.trim();
	if (value === "") return null;
	const match = /^(\d{1,3})(?::(\d{1,2}))?$/.exec(value);
	if (!match) return Number.NaN;
	const seconds = match[2] == null ? 0 : Number(match[2]);
	if (match[2] != null && (match[2].length !== 2 || seconds >= SECONDS_PER_MINUTE))
		return Number.NaN;
	return Number(match[1]) * SECONDS_PER_MINUTE + seconds;
}

/** Seconds as the field shows them: whole minutes alone ("4"), otherwise minutes and seconds ("0:30"). */
export function durationText(seconds: number | null | undefined): string {
	if (seconds == null) return "";
	const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
	const rest = seconds % SECONDS_PER_MINUTE;
	return rest === 0 ? String(minutes) : `${minutes}:${String(rest).padStart(2, "0")}`;
}

/** Minutes, possibly with a part of a minute, read the same way: 12 is "12", 0.5 is "0:30". */
export function minutesText(minutes: number): string {
	return durationText(Math.round(minutes * SECONDS_PER_MINUTE));
}
