import { Field, FormStep, NavButtons, SelectField } from "@/components/form";
import { t } from "@/i18n";
import { yesterdayIso } from "@/utils/validation";
import type { ColoniasAnswers } from "../coloniasAnswers";

const COLONIAS_SCHOOL_YEARS = [
	{ value: "ANO_3", label: t("data.schoolYears.ANO_3") },
	{ value: "ANO_4", label: t("data.schoolYears.ANO_4") },
];

type ChildAnswers = Pick<ColoniasAnswers, "childName" | "childBirthDate" | "schoolYear">;

interface StepChildInfoProps {
	value: ChildAnswers;
	onChange: (change: Partial<ChildAnswers>) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepChildInfo({ value, onChange, onBack, onNext }: Readonly<StepChildInfoProps>) {
	const canProceed = value.childName.trim().length > 0 && value.childBirthDate.length > 0;

	return (
		<FormStep title={t("shared.childForm.title")}>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("shared.childForm.fullName")}
					value={value.childName}
					onChange={(childName) => onChange({ childName })}
					required
					colSpan={2}
				/>
				<Field
					label={t("shared.childForm.birthDate")}
					value={value.childBirthDate}
					type="date"
					onChange={(childBirthDate) => onChange({ childBirthDate })}
					max={yesterdayIso()}
					required
				/>
				<SelectField
					label={t("colonias.schoolYear")}
					value={value.schoolYear}
					onChange={(schoolYear) => onChange({ schoolYear })}
					options={COLONIAS_SCHOOL_YEARS}
					placeholder={t("common.select")}
				/>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</FormStep>
	);
}
