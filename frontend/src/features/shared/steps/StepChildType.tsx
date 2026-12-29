import { FormStep } from "@/components/form";
import { BackButton, LinkCard } from "@/components/ui";
import { t } from "@/i18n";

interface StepChildTypeProps {
	onChoose: (isAdccaAthlete: boolean) => void;
	onBack: () => void;
}

/** Whether the child of a camp sign-up is one of the club's athletes or someone new. */
export function StepChildType({ onChoose, onBack }: Readonly<StepChildTypeProps>) {
	return (
		<FormStep title={t("shared.childType.title")} subtitle={t("shared.childType.subtitle")}>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<LinkCard
					onClick={() => onChoose(true)}
					icon="verified_user"
					title={t("shared.childType.existingAthlete")}
					description={t("shared.childType.existingAthleteDesc")}
					action={t("shared.childType.choose")}
				/>
				<LinkCard
					onClick={() => onChoose(false)}
					icon="person_add"
					title={t("shared.childType.newChild")}
					description={t("shared.childType.newChildDesc")}
					action={t("shared.childType.choose")}
				/>
			</div>
			<BackButton onClick={onBack} label={t("common.back")} />
		</FormStep>
	);
}
