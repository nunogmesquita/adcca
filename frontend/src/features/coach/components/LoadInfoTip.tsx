import { InfoTip } from "@/components/ui/InfoTip";
import { t } from "@/i18n";

/** What the load (Carga) is and how it is worked out, beside wherever it is shown. */
export function LoadInfoTip() {
	return (
		<InfoTip title={t("coach.effort.loadTipTitle")} example={t("coach.effort.loadTipExample")}>
			{t("coach.effort.loadTip")}
		</InfoTip>
	);
}
