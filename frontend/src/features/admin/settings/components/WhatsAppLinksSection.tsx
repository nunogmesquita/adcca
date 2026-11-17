import { fetchWhatsAppLinks, updateWhatsAppLink, type WhatsAppLinkItem } from "@/api/activities";
import { t } from "@/i18n";
import { type ActivityLinkRow, ActivityLinksSection } from "./ActivityLinksSection";

const toRow = (item: WhatsAppLinkItem): ActivityLinkRow => ({
	activityId: item.activityId,
	sport: item.sport,
	level: item.level,
	link: item.whatsappGroupLink,
});

const load = async () => (await fetchWhatsAppLinks()).map(toRow);
const save = async (id: string, link: string | null) => toRow(await updateWhatsAppLink(id, link));

/** Each activity's WhatsApp group invite. */
export function WhatsAppLinksSection() {
	return (
		<ActivityLinksSection
			title={t("admin.settings.whatsapp.title")}
			placeholder="https://chat.whatsapp.com/..."
			load={load}
			save={save}
		/>
	);
}
