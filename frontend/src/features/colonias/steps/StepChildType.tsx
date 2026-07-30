import { StepChildType as SharedStepChildType } from "@/features/shared/steps/StepChildType";
import { coloniasTexts as t } from "../colonias.texts";

interface StepChildTypeProps {
	onSelectExisting: () => void;
	onSelectNew: () => void;
	onBack: () => void;
}

export function StepChildType(props: Readonly<StepChildTypeProps>) {
	return <SharedStepChildType texts={t.stepChildType} backLabel={t.navigation.back} {...props} />;
}
