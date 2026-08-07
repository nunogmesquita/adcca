import { StepChildType as SharedStepChildType } from "@/features/shared/steps/StepChildType";
import { t } from "@/i18n";

interface StepChildTypeProps {
	onSelectExisting: () => void;
	onSelectNew: () => void;
	onBack?: () => void;
}

export function StepChildType(props: Readonly<StepChildTypeProps>) {
	return (
		<SharedStepChildType
			texts={{
				title: t("colonias.stepChildType.title"),
				subtitle: t("colonias.stepChildType.subtitle"),
				existingAthlete: t("colonias.stepChildType.existingAthlete"),
				existingAthleteDesc: t("colonias.stepChildType.existingAthleteDesc"),
				newChild: t("colonias.stepChildType.newChild"),
				newChildDesc: t("colonias.stepChildType.newChildDesc"),
			}}
			backLabel={props.onBack ? t("common.back") : undefined}
			{...props}
		/>
	);
}
