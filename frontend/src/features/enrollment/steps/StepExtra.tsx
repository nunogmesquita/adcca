import { FormStep, NavButtons, YesNoField } from "@/components/form";
import { useSchedulesContent } from "@/hooks/useSchedulesContent";
import { t } from "@/i18n";
import { formatPercent } from "@/utils/formatPercent";
import { genderKey } from "@/utils/genderKey";
import { shortName } from "@/utils/shortName";
import type { EnrollmentAnswers } from "../enrollmentAnswers";

interface StepExtraProps {
	answers: Pick<EnrollmentAnswers, "athlete" | "hasSibling" | "isCoachChild">;
	onChange: (change: Partial<EnrollmentAnswers>) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepExtra({ answers, onChange, onBack, onNext }: Readonly<StepExtraProps>) {
	const { athlete, hasSibling, isCoachChild } = answers;
	const name = shortName(athlete.name);
	const article = athlete.gender === "M" ? "O" : "A";
	const canProceed = hasSibling !== null && isCoachChild !== null;
	// Discounts are set by the club in the admin panel (the same values Horários shows).
	const { content } = useSchedulesContent();

	return (
		<FormStep title={t("enrollment.stepExtra.title")}>
			<YesNoField
				question={t("enrollment.stepExtra.siblingQuestion", { article, name })}
				hint={
					content.siblingDiscount > 0
						? t("enrollment.stepExtra.siblingDiscountNote", {
								percent: formatPercent(content.siblingDiscount),
							})
						: undefined
				}
				name="has-sibling"
				value={hasSibling}
				onChange={(yes) => onChange({ hasSibling: yes })}
			/>
			<YesNoField
				question={t(`gendered.${genderKey(athlete.gender)}.coachChildQuestion`, { article, name })}
				name="coach-child"
				value={isCoachChild}
				onChange={(yes) => onChange({ isCoachChild: yes })}
			/>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</FormStep>
	);
}
