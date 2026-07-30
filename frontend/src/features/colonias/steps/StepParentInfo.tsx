import { StepParentInfo as SharedStepParentInfo } from "@/features/shared/steps/StepParentInfo";
import { t } from "@/i18n";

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
	return <SharedStepParentInfo title={t("colonias.stepParent.title")} {...props} />;
}
