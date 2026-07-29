import { Field } from "@/components/form";
import { coloniasTexts as t } from "../colonias.texts";
import { NavButtons } from "../components/NavButtons";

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
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepChildInfo.title}</h2>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label="Nome completo"
					value={childName}
					onChange={setChildName}
					required
					colSpan={2}
				/>
				<Field
					label="Data de nascimento"
					value={childBirthDate}
					type="date"
					onChange={setChildBirthDate}
					required
				/>
				<Field label="Ano escolar" value={schoolYear} onChange={setSchoolYear} />
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</div>
	);
}
