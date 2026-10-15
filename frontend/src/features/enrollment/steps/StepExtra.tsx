import { FormStep, NavButtons, YesNoField } from "@/components/form";
import { t } from "@/i18n";

interface StepExtraProps {
	hasSibling: boolean | null;
	setHasSibling: (v: boolean) => void;
	siblingName: string;
	setSiblingName: (v: string) => void;
	isCoachChild: boolean | null;
	setIsCoachChild: (v: boolean) => void;
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
}

export function StepExtra({
	hasSibling,
	setHasSibling,
	isCoachChild,
	setIsCoachChild,
	athleteName,
	athleteGender,
	onBack,
	onNext,
}: Readonly<StepExtraProps>) {
	const article = athleteGender === "M" ? "O" : "A";
	const canProceed = hasSibling !== null && isCoachChild !== null;

	return (
		<FormStep title={t("enrollment.stepExtra.title")} subtitle={t("enrollment.stepExtra.subtitle")}>
			<YesNoField
				question={t("enrollment.stepExtra.siblingQuestion", { article, name: athleteName })}
				hint={t("enrollment.stepExtra.siblingDiscountNote")}
				name="has-sibling"
				value={hasSibling}
				onChange={setHasSibling}
			/>
			<YesNoField
				question={t("enrollment.stepExtra.coachChildQuestion", { article, name: athleteName })}
				name="coach-child"
				value={isCoachChild}
				onChange={setIsCoachChild}
			/>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</FormStep>
	);
}
