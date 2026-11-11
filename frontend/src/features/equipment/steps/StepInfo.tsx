import { FormStep, NavButtons } from "@/components/form";
import { t } from "@/i18n";

interface StepInfoProps {
	onBack: () => void;
	onNext: () => void;
}

export function StepInfo({ onBack, onNext }: Readonly<StepInfoProps>) {
	return (
		<FormStep title={t("equipment.stepInfo.title")}>
			<div className="bg-surface border border-outline p-5 text-body-md text-prose text-on-surface-variant whitespace-pre-line">
				{t("equipment.stepInfo.content")}
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed />
		</FormStep>
	);
}
