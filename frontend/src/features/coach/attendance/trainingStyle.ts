import type { TrainingState } from "./trainings";

/** How a training's day looks on the month and the year: filled when recorded, amber when missing. */
export const STATE_CLASSES: Record<TrainingState, string> = {
	done: "bg-navy-fill text-on-navy-fill",
	todo: "bg-status-warning-bg text-status-warning-text ring-2 ring-inset ring-status-warning-text",
	next: "bg-surface text-on-surface ring-[1.5px] ring-inset ring-navy-ink",
};
