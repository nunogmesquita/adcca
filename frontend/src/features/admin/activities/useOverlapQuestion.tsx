import { useRef, useState } from "react";
import { ScheduleOverlapDialog } from "./components/ScheduleOverlapDialog";
import { findOverlappingSlots, type ScheduleEntry, type SlotOverlap } from "./scheduleEntries";

/** Before a save: when slots of the schedule overlap, asks whether to keep them. */
export function useOverlapQuestion() {
	const [overlaps, setOverlaps] = useState<SlotOverlap[] | null>(null);
	const answer = useRef<((keep: boolean) => void) | null>(null);

	/** Resolves true when nothing overlaps, or when the admin keeps it so. */
	function keepsOverlaps(schedule: ScheduleEntry[]): Promise<boolean> {
		const found = findOverlappingSlots(schedule);
		if (found.length === 0) return Promise.resolve(true);
		return new Promise((resolve) => {
			answer.current = resolve;
			setOverlaps(found);
		});
	}

	function reply(keep: boolean) {
		answer.current?.(keep);
		answer.current = null;
		setOverlaps(null);
	}

	const overlapQuestion = (
		<ScheduleOverlapDialog
			overlaps={overlaps}
			onConfirm={() => reply(true)}
			onCancel={() => reply(false)}
		/>
	);
	return { keepsOverlaps, overlapQuestion };
}
