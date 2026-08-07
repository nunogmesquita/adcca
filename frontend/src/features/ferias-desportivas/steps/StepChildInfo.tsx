import { Field, NavButtons } from "@/components/form";
import { t } from "@/i18n";
import { yesterdayIso } from "@/utils/validation";

interface StepChildInfoProps {
	childName: string;
	setChildName: (v: string) => void;
	childBirthDate: string;
	setChildBirthDate: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepChildInfo({
	childName,
	setChildName,
	childBirthDate,
	setChildBirthDate,
	onBack,
	onNext,
}: Readonly<StepChildInfoProps>) {
	const canProceed = childName.trim().length > 0 && childBirthDate.length > 0;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("ferias.stepChildInfo.title")}
			</h2>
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
					required
				/>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</div>
	);
}
