import { EMD_STATUSES, fetchEmd, saveEmd } from "@/api/coachPhysical";
import { t } from "@/i18n";
import { PaperworkStatePanel } from "./PaperworkStatePanel";

interface EmdPanelProps {
	readonly athleteId: string;
	readonly canEdit: boolean;
	readonly card?: boolean;
}

/** This season's exame médico-desportivo: to do, done but unsigned, or done. */
export function EmdPanel({ athleteId, canEdit, card }: EmdPanelProps) {
	return (
		<PaperworkStatePanel
			key={athleteId}
			title={t("coach.physical.emd.title")}
			badge="emd"
			options={EMD_STATUSES.map((value) => ({
				value,
				label: t(`coach.physical.emd.states.${value}`),
			}))}
			load={() => fetchEmd(athleteId)}
			save={(status) => saveEmd(athleteId, { status })}
			canEdit={canEdit}
			errorLoad={t("coach.physical.emd.errorLoad")}
			errorSave={t("coach.physical.emd.errorSave")}
			savedText={t("coach.physical.emd.saved")}
			card={card}
		/>
	);
}
