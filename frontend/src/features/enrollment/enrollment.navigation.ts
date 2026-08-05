import type { Step } from "./enrollment.constants";

export type NavigableStep = Exclude<Step, "type">;

export const NAVIGABLE_STEPS: NavigableStep[] = [
	"athlete",
	"activities",
	"extra",
	"parent",
	"summary",
	"uploads",
];

export const STEP_BACK: Record<string, NavigableStep> = {
	activities: "athlete",
	extra: "activities",
	parent: "extra",
	summary: "parent",
};

export const STEP_NEXT: Record<string, NavigableStep> = {
	athlete: "activities",
	activities: "extra",
	extra: "parent",
	parent: "summary",
};
