import { NavButtons } from "@/components/form";
import { equipmentTexts as t } from "../equipment.texts";

interface StepInfoProps {
	onBack: () => void;
	onNext: () => void;
}

export function StepInfo({ onBack, onNext }: Readonly<StepInfoProps>) {
	return (
		<div className="space-y-6">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepInfo.title}</h2>
			<div className="rounded-lg border border-border bg-bg-light p-5 text-sm text-gray-700 whitespace-pre-line leading-relaxed">
				{t.stepInfo.content}
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed />
		</div>
	);
}
