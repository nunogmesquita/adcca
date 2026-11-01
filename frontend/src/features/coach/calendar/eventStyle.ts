import type { TeamEvent, TeamEventType } from "@/api/coachCalendar";
import { t } from "@/i18n";

/** Colours per kind of event, from the status tokens so they read in light and dark mode. */
export const EVENT_CLASSES: Record<TeamEventType, string> = {
	TRAINING: "bg-plan-training-bg text-plan-training-text",
	GAME: "bg-primary text-white",
	GAME_ANALYSIS: "bg-status-info-bg text-status-info-text",
	MEETING_ATHLETES: "bg-status-warning-bg text-status-warning-text",
	MEETING_PARENTS: "bg-status-warning-bg text-status-warning-text",
	PHYSICAL_TEST: "bg-status-success-bg text-status-success-text",
	TOURNAMENT: "bg-primary-dark text-white",
	RECOVERY: "bg-status-accent-bg text-status-accent-text",
	OTHER: "bg-status-neutral-bg text-status-neutral-text",
};

/** Days the team doesn't train, on every planning sheet. */
export const PAUSE_CLASSES = "bg-status-neutral-bg text-status-neutral-text";

export function eventTypeLabel(type: TeamEventType): string {
	return t(`coach.calendar.type.${type}`);
}

/** What an event is called on the calendar: "UT 7", its title, or its kind. */
export function eventLabel(event: TeamEvent): string {
	if (event.type === "TRAINING" && event.utNumber != null) {
		const ut = t("coach.calendar.utLabel", { number: String(event.utNumber) });
		return event.title ? `${ut} · ${event.title}` : ut;
	}
	return event.title || eventTypeLabel(event.type);
}
