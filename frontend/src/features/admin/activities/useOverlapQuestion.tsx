import { useQuestion } from "@/hooks/useQuestion";
import { ScheduleOverlapDialog } from "./components/ScheduleOverlapDialog";
import { findOverlappingSlots, type ScheduleEntry, type SlotOverlap } from "./scheduleEntries";

/** Before a save: when slots of the schedule overlap, asks whether to keep them. */
export function useOverlapQuestion() {
	const { asked, ask, answer } = useQuestion<SlotOverlap[]>();

	/** Resolves true when nothing overlaps, or when the admin keeps it so. */
	async function keepsOverlaps(schedule: ScheduleEntry[]): Promise<boolean> {
		const found = findOverlappingSlots(schedule);
		return found.length === 0 || ask(found);
	}

	const overlapQuestion = (
		<ScheduleOverlapDialog
			overlaps={asked}
			onConfirm={() => answer(true)}
			onCancel={() => answer(false)}
		/>
	);
	return { keepsOverlaps, overlapQuestion };
}
