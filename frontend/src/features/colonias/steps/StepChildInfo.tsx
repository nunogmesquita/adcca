import { Field, NavButtons, SelectField } from "@/components/form";
import { t } from "@/i18n";
import { yesterdayIso } from "@/utils/validation";

const COLONIAS_SCHOOL_YEARS = [
	{ value: "ANO_3", label: t("data.schoolYears.ANO_3") },
	{ value: "ANO_4", label: t("data.schoolYears.ANO_4") },
];

interface StepChildInfoProps {
	childName: string;
	setChildName: (v: string) => void;
	childBirthDate: string;
	setChildBirthDate: (v: string) => void;
	schoolYear: string;
	setSchoolYear: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepChildInfo({
	childName,
	setChildName,
	childBirthDate,
	setChildBirthDate,
	schoolYear,
	setSchoolYear,
	onBack,
	onNext,
}: Readonly<StepChildInfoProps>) {
	const canProceed = childName.trim().length > 0 && childBirthDate.length > 0;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("colonias.stepChildInfo.title")}
			</h2>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("colonias.stepChildInfo.fullName")}
					value={childName}
					onChange={setChildName}
					required
					colSpan={2}
				/>
				<Field
					label={t("colonias.stepChildInfo.birthDate")}
					value={childBirthDate}
					type="date"
					onChange={setChildBirthDate}
					max={yesterdayIso()}
					required
				/>
				<SelectField
					label={t("colonias.stepChildInfo.schoolYear")}
					value={schoolYear}
					onChange={setSchoolYear}
					options={COLONIAS_SCHOOL_YEARS}
					placeholder={t("common.select")}
				/>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</div>
	);
}
