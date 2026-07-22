import { NavButtons } from "../components/NavButtons";
import { enrollmentTexts as t } from "../enrollment.texts";

interface StepUploadsProps {
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
}

export function StepUploads({
	athleteName,
	athleteGender,
	onBack,
	onNext,
}: Readonly<StepUploadsProps>) {
	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepUploads.title}</h2>
			<p className="text-sm text-text-light">{t.stepUploads.subtitle}</p>
			<div className="space-y-4">
				<div className="rounded-lg border-2 border-dashed border-border bg-bg-light p-8 text-center">
					<div className="text-3xl">📄</div>
					<p className="mt-2 text-sm font-medium text-gray-800">
						{t.stepUploads.athleteDoc(athleteGender, athleteName)}
					</p>
					<p className="mt-1 text-xs text-text-light">{t.stepUploads.uploadComingSoon}</p>
				</div>
				<div className="rounded-lg border-2 border-dashed border-border bg-bg-light p-8 text-center">
					<div className="text-3xl">📄</div>
					<p className="mt-2 text-sm font-medium text-gray-800">
						{t.stepUploads.parentDoc(athleteGender)}
					</p>
					<p className="mt-1 text-xs text-text-light">{t.stepUploads.uploadComingSoon}</p>
				</div>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={true} />
		</div>
	);
}
