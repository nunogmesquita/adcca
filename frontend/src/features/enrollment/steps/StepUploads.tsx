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

			<div className="rounded-xl border border-border bg-bg-light p-6 space-y-4">
				<div className="flex items-center gap-3">
					<span className="text-2xl">📄</span>
					<div>
						<p className="text-sm font-medium text-gray-800">
							{t.stepUploads.athleteDoc(athleteGender, athleteName)}
						</p>
						<p className="text-xs text-text-light">Fotografia e Cartão de Cidadão</p>
					</div>
				</div>
				<div className="flex items-center gap-3">
					<span className="text-2xl">📄</span>
					<div>
						<p className="text-sm font-medium text-gray-800">
							{t.stepUploads.parentDoc(athleteGender)}
						</p>
						<p className="text-xs text-text-light">Cartão de Cidadão</p>
					</div>
				</div>
			</div>

			<div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
				<p className="text-sm text-blue-800">
					Após submeter a inscrição, poderá carregar estes documentos na página de confirmação. O
					envio é opcional e pode ser feito mais tarde.
				</p>
			</div>

			<NavButtons onBack={onBack} onNext={onNext} canProceed={true} />
		</div>
	);
}
