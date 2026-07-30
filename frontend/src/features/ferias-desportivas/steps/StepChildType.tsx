import { StepChildType as SharedStepChildType } from "@/features/shared/steps/StepChildType";
import { pt, t } from "@/i18n";

interface StepChildTypeProps {
	onSelectExisting: () => void;
	onSelectNew: () => void;
	onBack: () => void;
}

export function StepChildType(props: Readonly<StepChildTypeProps>) {
	return (
		<SharedStepChildType texts={pt.ferias.stepChildType} backLabel={t("common.back")} {...props} />
	);
}
