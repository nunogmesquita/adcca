import { StepParentInfo as SharedStepParentInfo } from "@/features/shared/steps/StepParentInfo";
import { coloniasTexts as t } from "../colonias.texts";

interface StepParentInfoProps {
	name: string;
	setName: (v: string) => void;
	email: string;
	setEmail: (v: string) => void;
	phone: string;
	setPhone: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepParentInfo(props: Readonly<StepParentInfoProps>) {
	return <SharedStepParentInfo title={t.stepParent.title} {...props} />;
}
