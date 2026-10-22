export interface ScheduleEntry {
	/** Client-only row identity, so editing a time doesn't remount the row. Never sent to the API. */
	uid: string;
	weekday: string;
	startTime: string;
	endTime: string;
}

export type ScheduleSlot = Omit<ScheduleEntry, "uid">;

export function newScheduleEntry(slot: ScheduleSlot): ScheduleEntry {
	return { uid: crypto.randomUUID(), ...slot };
}

export function toScheduleRequest(schedule: ScheduleEntry[]): ScheduleSlot[] {
	return schedule.map(({ weekday, startTime, endTime }) => ({ weekday, startTime, endTime }));
}
