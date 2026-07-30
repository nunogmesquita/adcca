import { StepChildType as SharedStepChildType } from "@/features/shared/steps/StepChildType";
import { feriasTexts as t } from "../feriasDesportivas.texts";

interface StepChildTypeProps {
	onSelectExisting: () => void;
	onSelectNew: () => void;
	onBack: () => void;
}

export function StepChildType(props: Readonly<StepChildTypeProps>) {
	return <SharedStepChildType texts={t.stepChildType} backLabel={t.navigation.back} {...props} />;
}
