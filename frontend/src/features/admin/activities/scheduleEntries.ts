import type { CourtShare } from "@/api/activities";
import { timeToMinutes } from "@/features/admin/schedules/schedule.utils";

export interface ScheduleEntry {
	/** Client-only row identity, so editing a time doesn't remount the row. Never sent to the API. */
	uid: string;
	weekday: string;
	startTime: string;
	endTime: string;
	/** How much of the court the training has; null or missing while nobody said. */
	courtShare?: CourtShare | null;
}

export type ScheduleSlot = Omit<ScheduleEntry, "uid">;

export function newScheduleEntry(slot: ScheduleSlot): ScheduleEntry {
	return { uid: crypto.randomUUID(), ...slot };
}

export function toScheduleRequest(schedule: ScheduleEntry[]): ScheduleSlot[] {
	return schedule.map(({ uid: _uid, ...slot }) => slot);
}

export interface SlotOverlap {
	first: ScheduleSlot;
	second: ScheduleSlot;
}

/** An activity needs at least one slot: without one it has no day or time to show or enrol in. */
export function hasSlots(schedule: ScheduleSlot[]): boolean {
	return schedule.length > 0;
}

/** True when every slot has both times filled in and ends after it starts. */
export function hasValidTimes(schedule: ScheduleSlot[]): boolean {
	return schedule.every(
		(s) => s.startTime && s.endTime && timeToMinutes(s.startTime) < timeToMinutes(s.endTime),
	);
}

/** Slots of the same weekday whose half-open intervals [start, end) intersect. */
export function findOverlappingSlots(schedule: ScheduleSlot[]): SlotOverlap[] {
	const overlaps: SlotOverlap[] = [];
	for (let i = 0; i < schedule.length; i++) {
		for (let j = i + 1; j < schedule.length; j++) {
			const a = schedule[i] as ScheduleSlot;
			const b = schedule[j] as ScheduleSlot;
			if (
				a.weekday === b.weekday &&
				timeToMinutes(a.startTime) < timeToMinutes(b.endTime) &&
				timeToMinutes(b.startTime) < timeToMinutes(a.endTime)
			) {
				overlaps.push({ first: a, second: b });
			}
		}
	}
	return overlaps;
}
