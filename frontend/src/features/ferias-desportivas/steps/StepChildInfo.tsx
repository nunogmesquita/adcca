import { Field, FormStep, NavButtons } from "@/components/form";
import { t } from "@/i18n";
import { validateNif, yesterdayIso } from "@/utils/validation";

interface StepChildInfoProps {
	childName: string;
	setChildName: (v: string) => void;
	childBirthDate: string;
	setChildBirthDate: (v: string) => void;
	childNif: string;
	setChildNif: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepChildInfo({
	childName,
	setChildName,
	childBirthDate,
	setChildBirthDate,
	childNif,
	setChildNif,
	onBack,
	onNext,
}: Readonly<StepChildInfoProps>) {
	const canProceed =
		childName.trim().length > 0 && childBirthDate.length > 0 && validateNif(childNif);

	return (
		<FormStep title={t("ferias.stepChildInfo.title")}>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("ferias.stepChildInfo.fullName")}
					value={childName}
					onChange={setChildName}
					required
					colSpan={2}
				/>
				<Field
					label={t("ferias.stepChildInfo.birthDate")}
					value={childBirthDate}
					type="date"
					onChange={setChildBirthDate}
					max={yesterdayIso()}
					hint={t("ferias.stepChildInfo.birthDateHint")}
					required
				/>
				<Field
					label={t("ferias.stepChildInfo.nif")}
					value={childNif}
					onChange={setChildNif}
					digitsOnly
					maxLength={9}
					validate={validateNif}
					errorMessage={t("enrollment.validation.invalidNif")}
					hint={t("enrollment.hints.nif")}
					required
				/>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</FormStep>
	);
}
