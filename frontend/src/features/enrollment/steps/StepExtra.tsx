import { FormStep, NavButtons, YesNoField } from "@/components/form";
import { useSchedulesContent } from "@/hooks/useSchedulesContent";
import { t } from "@/i18n";
import { formatPercent } from "@/utils/formatPercent";
import { genderKey } from "@/utils/genderKey";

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
	// Discounts are set by the club in the admin panel (the same values Horários shows).
	const { content } = useSchedulesContent();

	return (
		<FormStep title={t("enrollment.stepExtra.title")}>
			<YesNoField
				question={t("enrollment.stepExtra.siblingQuestion", { article, name: athleteName })}
				hint={
					content.siblingDiscount > 0
						? t("enrollment.stepExtra.siblingDiscountNote", {
								percent: formatPercent(content.siblingDiscount),
							})
						: undefined
				}
				name="has-sibling"
				value={hasSibling}
				onChange={setHasSibling}
			/>
			<YesNoField
				question={t(`gendered.${genderKey(athleteGender)}.coachChildQuestion`, {
					article,
					name: athleteName,
				})}
				name="coach-child"
				value={isCoachChild}
				onChange={setIsCoachChild}
			/>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</FormStep>
	);
}
