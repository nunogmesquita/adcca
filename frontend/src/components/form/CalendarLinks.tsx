import type { ActivityLink } from "@/api/client";
import { t } from "@/i18n";
import { ActivityLinkButtons } from "./ActivityLinkButtons";

/** A calendar page, drawn in the button's text colour. */
function CalendarIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			className="size-6 shrink-0 fill-none stroke-current"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<rect x="3.5" y="5" width="17" height="15.5" rx="2" />
			<path d="M3.5 10h17M8 3v4M16 3v4" />
		</svg>
	);
}

/** The Google Calendars of the activities a child was enrolled in, for parents to subscribe to. */
export function CalendarLinks({ links }: Readonly<{ links: ActivityLink[] }>) {
	return (
		<ActivityLinkButtons
			links={links}
			title={t("enrollment.stepUploads.calendarTitle")}
			description={t("enrollment.stepUploads.calendarDescription")}
			action={t("enrollment.stepUploads.calendarJoinBtn")}
			icon={<CalendarIcon />}
			className="border-primary/30 bg-surface"
			buttonClassName="bg-primary hover:opacity-90 focus-visible:outline-primary"
		/>
	);
}
