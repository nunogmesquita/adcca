import { NavTabs } from "@/components/ui";
import { t } from "@/i18n";

/** The two kinds of equipment order: the club's own families and coaches, and the public's. */
export function EquipmentTabs() {
	return (
		<NavTabs
			label={t("admin.equipment.tabs.label")}
			tabs={[
				{ to: "/admin/equipamentos", label: t("admin.equipment.tabs.club"), end: true },
				{ to: "/admin/equipamentos/loja", label: t("admin.equipment.tabs.shop") },
			]}
		/>
	);
}
