import { fetchModelo2, MODELO2_STATUSES, saveModelo2 } from "@/api/coachPhysical";
import { t } from "@/i18n";
import { PaperworkStatePanel } from "./PaperworkStatePanel";

interface Modelo2PanelProps {
	readonly athleteId: string;
	readonly canEdit: boolean;
	readonly card?: boolean;
}

/** This season's Modelo 2 of a Futsal player: still to hand in, or handed in. */
export function Modelo2Panel({ athleteId, canEdit, card }: Modelo2PanelProps) {
	return (
		<PaperworkStatePanel
			key={athleteId}
			title={t("coach.physical.modelo2.title")}
			badge="modelo2"
			options={MODELO2_STATUSES.map((value) => ({
				value,
				label: t(`coach.physical.modelo2.states.${value}`),
			}))}
			load={() => fetchModelo2(athleteId)}
			save={(status) => saveModelo2(athleteId, { status })}
			canEdit={canEdit}
			errorLoad={t("coach.physical.modelo2.errorLoad")}
			errorSave={t("coach.physical.modelo2.errorSave")}
			savedText={t("coach.physical.modelo2.saved")}
			card={card}
		/>
	);
}
