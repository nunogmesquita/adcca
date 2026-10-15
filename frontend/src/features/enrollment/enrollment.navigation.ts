import type { Step } from "./enrollment.constants";

export type NavigableStep = Exclude<Step, "type">;

// The activity comes first: parents arrive knowing what they want their child to do.
export const NAVIGABLE_STEPS: NavigableStep[] = [
	"activities",
	"athlete",
	"extra",
	"parent",
	"summary",
	"uploads",
];

export const STEP_BACK: Record<string, NavigableStep> = {
	athlete: "activities",
	extra: "athlete",
	parent: "extra",
	summary: "parent",
};

export const STEP_NEXT: Record<string, NavigableStep> = {
	activities: "athlete",
	athlete: "extra",
	extra: "parent",
	parent: "summary",
};
