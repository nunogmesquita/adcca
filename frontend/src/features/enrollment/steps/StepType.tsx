import { enrollmentTexts as t } from "../enrollment.texts";

interface StepTypeProps {
	onSelect: () => void;
}

export function StepType({ onSelect }: Readonly<StepTypeProps>) {
	return (
		<div className="space-y-4">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepType.title}</h2>
			<p className="text-sm text-text-light">{t.stepType.subtitle}</p>
			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
				<button
					type="button"
					onClick={onSelect}
					className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5 cursor-pointer"
				>
					<div className="text-2xl">📝</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-primary">
						{t.stepType.newEnrollment}
					</h3>
					<p className="mt-1 text-xs text-text-light">{t.stepType.newEnrollmentDesc}</p>
				</button>
				<div className="cursor-not-allowed rounded-xl border-2 border-border bg-bg-light p-6 text-left opacity-50">
					<div className="text-2xl">🔄</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-gray-400">
						{t.stepType.renewal}
					</h3>
					<p className="mt-1 text-xs text-text-light">{t.stepType.renewalDesc}</p>
				</div>
			</div>
		</div>
	);
}
