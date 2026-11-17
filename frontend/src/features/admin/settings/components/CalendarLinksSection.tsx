import { type CalendarLinkItem, fetchCalendarLinks, updateCalendarLink } from "@/api/activities";
import { t } from "@/i18n";
import { type ActivityLinkRow, ActivityLinksSection } from "./ActivityLinksSection";

const toRow = (item: CalendarLinkItem): ActivityLinkRow => ({
	activityId: item.activityId,
	sport: item.sport,
	level: item.level,
	link: item.googleCalendarLink,
});

const load = async () => (await fetchCalendarLinks()).map(toRow);
const save = async (id: string, link: string | null) => toRow(await updateCalendarLink(id, link));

/** Each activity's Google Calendar, which parents can add to their own. */
export function CalendarLinksSection() {
	return (
		<ActivityLinksSection
			title={t("admin.settings.calendars.title")}
			placeholder="https://calendar.google.com/..."
			load={load}
			save={save}
		/>
	);
}
